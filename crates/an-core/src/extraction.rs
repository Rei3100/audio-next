//! Persistent extraction queue and registration of worker results.
mod runner;

pub use runner::ExtractionRunner;
pub(crate) use runner::video_probe;

use std::{
    collections::HashMap,
    error::Error,
    path::{Path, PathBuf},
};

use rusqlite::{OptionalExtension, Row, params};
use serde::Serialize;
use serde_json::Value;

use crate::catalogue::{decode_path, encode_path, source_from_row};
use crate::{Catalogue, SearchHit, Source, TrackDetails};

type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Job {
    pub id: i64,
    pub track_id: i64,
    pub title: String,
    pub request: String,
    pub state: String,
    pub input: String,
    pub archive_entry: Option<String>,
    pub region_id: Option<i64>,
    pub range_start: Option<i64>,
    pub range_end: Option<i64>,
    pub sample_rate: Option<u32>,
    pub output_dir: String,
    pub created_at: i64,
    pub started_at: Option<i64>,
    pub finished_at: Option<i64>,
    pub reason: Option<String>,
    pub method: Value,
    pub events: Vec<JobEvent>,
}

#[derive(Serialize)]
pub struct JobEvent {
    pub at: i64,
    pub phase: String,
    pub details: Value,
}

#[derive(Serialize)]
pub struct ExtractionResult {
    pub id: i64,
    pub label: String,
    pub status: String,
    pub chosen: bool,
    pub details: Value,
}

fn json_column(row: &Row<'_>, index: usize) -> rusqlite::Result<Value> {
    serde_json::from_str(&row.get::<_, String>(index)?).map_err(|err| {
        rusqlite::Error::FromSqlConversionFailure(index, rusqlite::types::Type::Text, Box::new(err))
    })
}

impl Catalogue {
    pub fn submit_extraction(
        &self,
        root: &Path,
        track_id: i64,
        request: &str,
        region_id: Option<i64>,
    ) -> Result<i64> {
        let request = request.trim();
        if request.is_empty() || request.chars().count() > 500 {
            return Err("Enter a sound request of 1–500 characters".into());
        }
        let region = region_id
            .map(|id| -> Result<_> {
                self.saved_region(track_id, id)?.ok_or_else(|| {
                    format!("Region {id} is unavailable for track {track_id}").into()
                })
            })
            .transpose()?;
        let track = if region.is_some() {
            self.playable_track(track_id)?
        } else {
            self.extraction_track(track_id)?
        }
        .ok_or("No readable input location")?;
        let (start, end) = if let Some(region) = region {
            if region.start_sample >= region.end_sample
                || track.duration_samples.is_none_or(|n| region.end_sample > n)
            {
                return Err(crate::CatalogueError::InvalidRegion.into());
            }
            (Some(region.start_sample), Some(region.end_sample))
        } else {
            let end = track.duration_samples.filter(|&n| n > 0);
            (end.map(|_| 0), end)
        };
        let (entry, index) = match &track.hit.source {
            Source::File(_) => (None, None),
            Source::ZipEntry { entry, index, .. } => {
                (Some(entry.as_str()), Some(i64::try_from(*index)?))
            }
        };
        let tx = self.conn.unchecked_transaction()?;
        let id: i64 = tx.query_row(
            "INSERT INTO extraction_job (track_id, content_id, location_id, input_path,
             archive_entry, archive_index, title, request, range_start, range_end, region_id, output_dir)
             SELECT id, content_id, ?2, ?3, ?4, ?5, title, ?6, ?7, ?8, ?9, '' FROM track WHERE id = ?1
             RETURNING id",
            params![
                track_id,
                track.hit.file_id,
                encode_path(track.hit.source.path()),
                entry,
                index,
                request,
                start.map(i64::try_from).transpose()?,
                end.map(i64::try_from).transpose()?,
                region_id,
            ],
            |row| row.get(0),
        )?;
        tx.execute(
            "UPDATE extraction_job SET output_dir = ?2 WHERE id = ?1",
            params![
                id,
                root.join("derived")
                    .join(format!("extraction-{id}"))
                    .to_str()
                    .ok_or("Output path is not Unicode")?
            ],
        )?;
        tx.commit()?;
        Ok(id)
    }

    pub fn extraction_jobs(&self) -> Result<Vec<Job>> {
        let mut query = self.conn.prepare(
            "SELECT id, track_id, title, request, state, input_path, archive_entry, range_start,
             range_end, output_dir, created_at, started_at, finished_at, reason,
             coalesce(json_extract(worker_result, '$.provenance'), 'null'), region_id,
             (SELECT sample_rate FROM content WHERE content.id = content_id)
             FROM extraction_job ORDER BY id DESC",
        )?;
        let mut events = self.conn.prepare_cached(
            "SELECT at, phase, details FROM extraction_event WHERE job_id = ?1 ORDER BY id",
        )?;
        let jobs = query.query_map([], |row| {
            let id = row.get(0)?;
            let events = events
                .query_map([id], |row| {
                    Ok(JobEvent {
                        at: row.get(0)?,
                        phase: row.get(1)?,
                        details: json_column(row, 2)?,
                    })
                })?
                .collect::<rusqlite::Result<_>>()?;
            Ok(Job {
                id,
                track_id: row.get(1)?,
                title: row.get(2)?,
                request: row.get(3)?,
                state: row.get(4)?,
                input: decode_path(&row.get::<_, Vec<u8>>(5)?)?
                    .to_string_lossy()
                    .into_owned(),
                archive_entry: row.get(6)?,
                region_id: row.get(15)?,
                range_start: row.get(7)?,
                range_end: row.get(8)?,
                sample_rate: row.get(16)?,
                output_dir: row.get(9)?,
                created_at: row.get(10)?,
                started_at: row.get(11)?,
                finished_at: row.get(12)?,
                reason: row.get(13)?,
                method: json_column(row, 14)?,
                events,
            })
        })?;
        Ok(jobs.collect::<rusqlite::Result<_>>()?)
    }

    pub fn cancel_extraction(&self, id: i64) -> Result<()> {
        self.conn.execute(
            "UPDATE extraction_job SET state = CASE WHEN state = 'running' THEN 'stop_requested' ELSE 'stopped' END,
             reason = NULL, finished_at = CASE WHEN state = 'running' THEN NULL ELSE unixepoch() END
             WHERE id = ?1 AND state IN ('running', 'queued', 'resumable')", [id])?;
        Ok(())
    }

    pub fn retry_extraction(&self, id: i64) -> Result<()> {
        let tx = self.conn.unchecked_transaction()?;
        if tx.execute(
            "UPDATE extraction_job SET state = 'queued', reason = NULL, started_at = NULL, finished_at = NULL
             WHERE id = ?1 AND state IN ('stopped', 'resumable', 'failed')", [id])? > 0 {
            tx.execute("DELETE FROM extraction_event WHERE job_id = ?1", [id])?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn extraction_results(&self, track_id: i64) -> Result<Vec<ExtractionResult>> {
        let mut query = self.conn.prepare(
            "SELECT r.id, r.label, r.status, r.details,
             EXISTS (SELECT 1 FROM chosen_version v WHERE v.result_id = r.id)
             FROM extraction_result r
             JOIN extraction_job j ON j.id = r.job_id WHERE j.track_id = ?1 ORDER BY r.id DESC",
        )?;
        let rows = query.query_map([track_id], |row| {
            Ok(ExtractionResult {
                id: row.get(0)?,
                label: row.get(1)?,
                status: row.get(2)?,
                details: json_column(row, 3)?,
                chosen: row.get(4)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    /// Chooses the version of a track that plays: one of its results, or its original.
    pub fn choose_version(&self, track_id: i64, result_id: Option<i64>) -> Result<()> {
        let Some(result_id) = result_id else {
            self.conn
                .execute("DELETE FROM chosen_version WHERE track_id = ?1", [track_id])?;
            return Ok(());
        };
        let chosen = self.conn.execute(
            "INSERT INTO chosen_version (track_id, result_id)
             SELECT j.track_id, r.id FROM extraction_result r JOIN extraction_job j ON j.id = r.job_id
             WHERE j.track_id = ?1 AND r.id = ?2 AND r.derived_id IS NOT NULL
             ON CONFLICT (track_id) DO UPDATE SET result_id = excluded.result_id",
            params![track_id, result_id],
        )?;
        if chosen == 0 {
            return Err(format!("Result {result_id} is not a version of track {track_id}").into());
        }
        Ok(())
    }

    /// Replaces the audio of each track with its chosen version. The track keeps its identity and tags.
    pub fn apply_chosen_versions(&self, tracks: &mut [TrackDetails]) -> Result<()> {
        let chosen = self
            .conn
            .prepare("SELECT track_id, result_id FROM chosen_version")?
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<HashMap<i64, i64>>>()?;
        for track in tracks {
            let Some(&result) = chosen.get(&track.hit.track_id) else {
                continue;
            };
            let version = self
                .extraction_playback(result)?
                .ok_or_else(|| format!("The chosen version of {} is missing", track.hit.title))?;
            track.hit.source = version.hit.source;
            track.hit.file_id = version.hit.file_id;
            track.codec = version.codec;
            track.sample_rate = version.sample_rate;
            track.channels = version.channels;
            track.bit_depth = version.bit_depth;
            track.duration_samples = version.duration_samples;
            track.size = version.size;
        }
        Ok(())
    }

    pub fn extraction_playback(&self, id: i64) -> Result<Option<TrackDetails>> {
        Ok(self.conn.query_row(
            "SELECT r.label, r.path, c.codec, c.sample_rate, c.channels, c.bit_depth,
             c.duration_samples, l.id, l.size, t.artist, t.album
             FROM extraction_result r JOIN derived_item d ON d.id = r.derived_id
             JOIN content c ON c.id = d.content_id JOIN location l ON l.content_id = c.id AND l.path = r.path
             JOIN extraction_job j ON j.id = r.job_id JOIN track t ON t.id = j.track_id WHERE r.id = ?1",
            [id], |row| Ok(TrackDetails {
                extraction_only: false,
                hit: SearchHit {
                    track_id: -id, file_id: row.get(7)?,
                    source: Source::File(PathBuf::from(decode_path(&row.get::<_, Vec<u8>>(1)?)?)),
                    title: row.get(0)?, artist: row.get(9)?, album: row.get(10)?,
                },
                codec: row.get(2)?, sample_rate: row.get(3)?, channels: row.get(4)?,
                bit_depth: row.get(5)?, duration_samples: row.get::<_, Option<i64>>(6)?.map(|n| n as u64), size: row.get::<_, i64>(8)? as u64,
                recording_id: None, release_id: None,
            })).optional()?)
    }
}
