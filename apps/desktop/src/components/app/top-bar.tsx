import { Check, Laptop, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import product from '../../../../../product.json'
import { Logo } from '@/components/app/logo'

export type Screen = 'library' | 'now' | 'import' | 'tags' | 'jobs'

const tabs: [Screen, string, string][] = [
  ['library', 'ライブラリ', 'nav-library'],
  ['now', '再生中', 'nav-now-playing'],
  ['import', '取り込み', 'nav-import'],
  ['tags', 'タグと画像', 'nav-tags'],
  ['jobs', '処理', 'nav-jobs'],
]

export function TopBar({ screen, open, busy, disabled, search, children }: {
  screen: Screen
  open: (screen: Screen) => void
  /** The screen whose work is under way, marked with a dot. */
  busy: Screen | null
  disabled: Screen | null
  search: ReactNode
  children: ReactNode
}) {
  return <header className="relative z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-panel px-3">
    <div className="flex shrink-0 items-center gap-2 px-1.5">
      <Logo />
      <span className="hidden text-[15px] font-extrabold tracking-tight lg:inline">{product.displayName}</span>
    </div>
    <nav className="ml-1 flex shrink-0 items-center gap-0.5" aria-label="画面">
      {tabs.map(([value, label, testid]) => <button key={value} data-slot="nav" data-testid={testid}
        aria-current={screen === value ? 'page' : undefined} disabled={disabled === value} onClick={() => open(value)}
        className={cn('relative rounded-lg px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors',
          'hover:bg-muted/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
          screen === value && 'bg-muted text-foreground')}>
        {label}
        {busy === value && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-brand" aria-hidden />}
      </button>)}
    </nav>
    <div className="flex min-w-0 flex-1 justify-center">{search}</div>
    <div className="flex shrink-0 items-center gap-1.5">
      {children}
      <ThemeMenu />
    </div>
  </header>
}

function ThemeMenu() {
  const { theme, setTheme } = useTheme()
  const items = [['light', Sun, 'ライト'], ['dark', Moon, 'ダーク'], ['system', Laptop, 'システムに合わせる']] as const
  return <DropdownMenu>
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="テーマ">
            <Sun className="dark:hidden" />
            <Moon className="hidden dark:block" />
          </Button>
        </DropdownMenuTrigger>
      </TooltipTrigger>
      <TooltipContent>テーマ</TooltipContent>
    </Tooltip>
    <DropdownMenuContent align="end" className="w-48">
      {items.map(([value, Icon, label]) => <DropdownMenuItem key={value} onSelect={() => setTheme(value)} className="gap-2">
        <Icon className="size-4" />
        <span className="flex-1">{label}</span>
        {theme === value && <Check className="size-3.5" />}
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>
}
