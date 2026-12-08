import Link from 'next/link';
import { ArrowUpCircle, CheckCircle2, FlaskConical, HelpCircle, Download, Monitor, Terminal, ExternalLink } from 'lucide-react';
import {
  LATEST_DESKTOP_VERSION,
  LATEST_DESKTOP_RELEASE_DATE,
  DESKTOP_RELEASES_URL,
  DESKTOP_REPO_URL,
  getDesktopDownloads,
  type VersionStatus,
} from '@/lib/releaseInfo';

interface DesktopVersionViewProps {
  /** Version reported by the desktop app; omit to render the plain "latest release" page. */
  currentVersion?: string;
  status?: VersionStatus;
}

const STATUS_COPY: Record<VersionStatus, { title: string; tone: string; Icon: typeof CheckCircle2 }> = {
  outdated: { title: 'Update available', tone: 'text-amber-400 bg-amber-500/10', Icon: ArrowUpCircle },
  current: { title: "You're up to date", tone: 'text-emerald-400 bg-emerald-500/10', Icon: CheckCircle2 },
  ahead: { title: "You're on a pre-release build", tone: 'text-sky-400 bg-sky-500/10', Icon: FlaskConical },
  invalid: { title: 'Unrecognized version', tone: 'text-neutral-400 bg-neutral-800', Icon: HelpCircle },
};

function describe(status: VersionStatus | undefined, current: string | undefined) {
  const latest = `v${LATEST_DESKTOP_VERSION}`;
  switch (status) {
    case 'outdated':
      return `You're running v${current}. Putman Desktop ${latest} is available. Download it below and install it over your current version, your workflows stay on your machine.`;
    case 'current':
      return `v${current} is the latest version of Putman Desktop. Nothing to do here.`;
    case 'ahead':
      return `v${current} is newer than the latest public release (${latest}). You're probably running a development build.`;
    case 'invalid':
      return `"${current}" isn't a valid version number. The latest Putman Desktop release is ${latest}.`;
    default:
      return `The latest Putman Desktop release is ${latest}, released ${LATEST_DESKTOP_RELEASE_DATE}.`;
  }
}

export function DesktopVersionView({ currentVersion, status }: DesktopVersionViewProps) {
  const downloads = getDesktopDownloads();
  const copy = status ? STATUS_COPY[status] : null;
  const emphasizeDownloads = !status || status === 'outdated' || status === 'invalid';
  const platforms: { name: 'Windows' | 'Linux'; Icon: typeof Monitor }[] = [
    { name: 'Windows', Icon: Monitor },
    { name: 'Linux', Icon: Terminal },
  ];

  return (
    <div className="min-h-[calc(100vh-42px)] w-full flex justify-center px-4 py-14 sm:py-20">
      <div className="w-full max-w-2xl space-y-8">
        <header className="space-y-4">
          {copy ? (
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${copy.tone}`}>
              <copy.Icon className="w-3.5 h-3.5" />
              {copy.title}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-[#FF8A5C] bg-[#FF6C37]/10">
              <Download className="w-3.5 h-3.5" />
              Latest release
            </span>
          )}

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {status === 'outdated' ? (
              <>
                <span className="text-neutral-500 font-mono line-through decoration-2">v{currentVersion}</span>
                <span className="text-neutral-600 mx-3">→</span>
                <span className="font-mono">v{LATEST_DESKTOP_VERSION}</span>
              </>
            ) : (
              <>
                Putman Desktop <span className="font-mono">v{status && status !== 'invalid' ? currentVersion : LATEST_DESKTOP_VERSION}</span>
              </>
            )}
          </h1>

          <p className="text-sm leading-relaxed text-neutral-400 max-w-xl">{describe(status, currentVersion)}</p>
        </header>

        <section className="space-y-3" aria-labelledby="downloads-heading">
          <h2 id="downloads-heading" className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {emphasizeDownloads ? `Download v${LATEST_DESKTOP_VERSION}` : `Reinstall v${LATEST_DESKTOP_VERSION}`}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {platforms.map(({ name, Icon }) => (
              <div key={name} className="rounded-xl bg-[#121214] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Icon className="w-4 h-4 text-neutral-400" />
                  {name}
                </div>
                {downloads
                  .filter((d) => d.platform === name)
                  .map((d, i) => (
                    <a
                      key={d.id}
                      href={d.url}
                      className={`group flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                        i === 0 && emphasizeDownloads
                          ? 'bg-[#FF6C37] hover:bg-[#FF8A5C] text-white'
                          : 'bg-[#1a1a1e] hover:bg-[#222228] text-white'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold">{d.label}</span>
                        <span className={`block text-[11px] truncate ${i === 0 && emphasizeDownloads ? 'text-white/80' : 'text-neutral-500'}`}>
                          {d.description}
                        </span>
                      </span>
                      <Download className="w-4 h-4 shrink-0 opacity-80 group-hover:opacity-100" />
                    </a>
                  ))}
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500">
          <a href={`${DESKTOP_RELEASES_URL}/tag/v${LATEST_DESKTOP_VERSION}`} className="inline-flex items-center gap-1 hover:text-white transition-colors">
            Release notes <ExternalLink className="w-3 h-3" />
          </a>
          <a href={DESKTOP_RELEASES_URL} className="inline-flex items-center gap-1 hover:text-white transition-colors">
            All releases <ExternalLink className="w-3 h-3" />
          </a>
          <a href={DESKTOP_REPO_URL} className="inline-flex items-center gap-1 hover:text-white transition-colors">
            Source code <ExternalLink className="w-3 h-3" />
          </a>
          <Link href="/workflows" className="ml-auto hover:text-white transition-colors">
            Use Putman in the browser →
          </Link>
        </footer>
      </div>
    </div>
  );
}
