-- The version of a track that plays. A track without a row plays its original.
CREATE TABLE chosen_version (
    track_id INTEGER PRIMARY KEY REFERENCES track(id),
    result_id INTEGER NOT NULL REFERENCES extraction_result(id)
) STRICT;
