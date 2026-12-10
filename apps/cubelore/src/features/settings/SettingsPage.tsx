import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { Link } from 'react-router-dom'

export type Theme = 'system' | 'light' | 'dark'
const themes = [
  { value: 'system', label: 'Theo hệ thống' },
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
]

export default function SettingsPage({ theme, onThemeChange }: { theme: Theme; onThemeChange: (theme: Theme) => void }) {
  return (
    <div className="page-scroll h-full px-[var(--app-page-gutter)] py-[var(--app-page-inset)]">
      <div className="mx-auto grid max-w-3xl gap-4">
        <h1 className="text-2xl font-semibold">Cài đặt</h1>
        <section aria-labelledby="theme-heading" className="grid justify-items-start gap-3 rounded-lg border border-border bg-[var(--app-surface)] p-4">
          <h2 id="theme-heading" className="font-semibold">Giao diện</h2>
          <NavbarDropdown label="Chủ đề" value={theme} options={themes} onChange={(value) => onThemeChange(value as Theme)} />
        </section>
        <section aria-labelledby="backup-heading" className="grid gap-3 rounded-lg border border-border bg-[var(--app-surface)] p-4">
          <h2 id="backup-heading" className="font-semibold">Sao lưu tiến độ</h2>
          <p className="text-sm text-muted-foreground" id="backup-description">Xem tiến độ lưu trong trình duyệt và nhập hoặc xuất tệp sao lưu ở trang Dữ liệu.</p>
          <Link to="/data" className="w-fit text-sm font-semibold underline underline-offset-4">Mở trang Dữ liệu</Link>
        </section>
      </div>
    </div>
  )
}
