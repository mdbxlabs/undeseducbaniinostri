import { Link } from '@tanstack/react-router'
import { m } from '../paraglide/messages.js'
import { ReportProblem } from './report-problem'
import { ShareButton } from './share-button'

export const REPO_URL = 'https://github.com/mdbxlabs/undeseducbaniinostri'
export const MDBX_URL = 'https://mdbxlabs.com'

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-ink/15">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-ink-soft sm:flex-row sm:justify-between sm:px-8">
        <p className="max-w-prose">{m.footer_about()}</p>
        <p className="flex flex-wrap gap-5">
          <ShareButton />
          <ReportProblem />
          <Link to="/sustine">{m.footer_support()}</Link>
          <Link to="/de-verificat">{m.chk_footer()}</Link>
          <Link to="/date">{m.footer_data()}</Link>
          <Link to="/harta">{m.footer_map()}</Link>
          <Link to="/despre">{m.footer_about_page()}</Link>
          <Link to="/politica-editoriala">{m.footer_editorial()}</Link>
          <Link to="/corecturi">{m.footer_corrections()}</Link>
          <Link to="/licente">{m.footer_licenses()}</Link>
          <Link to="/confidentialitate">{m.footer_privacy()}</Link>
          <Link to="/termeni">{m.footer_terms()}</Link>
          <Link to="/credite">{m.footer_credits()}</Link>
          <a href={REPO_URL}>{m.footer_code()}</a>
          <a href={`${REPO_URL}/blob/main/LICENSE`}>{m.footer_license()}</a>
        </p>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-ink-soft sm:px-8">
        <a href={MDBX_URL} className="inline-block">
          <img
            src="/brand/mdbxlabs-semnatura.svg"
            alt={m.footer_by_mdbxlabs()}
            width={188}
            height={28}
            className="h-5 w-auto"
          />
        </a>
      </p>
    </footer>
  )
}
