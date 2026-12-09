import React, { useState } from 'react';
import { ExternalLink, FolderGit2, Globe, Info } from 'lucide-react';
import { isConfiguredUrl, PROJECT_LINKS } from '../config/projectLinks';

interface ProjectLinksButtonsProps {
  variant?: 'light' | 'dark';
}

export function ProjectLinksButtons({ variant = 'light' }: ProjectLinksButtonsProps) {
  const [notice, setNotice] = useState<string>('');

  const demoConfigured = isConfiguredUrl(PROJECT_LINKS.liveDemoUrl);
  const repoConfigured = isConfiguredUrl(PROJECT_LINKS.githubRepoUrl);

  const demoButtonClass =
    variant === 'dark'
      ? 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0';

  const repoButtonClass =
    variant === 'dark'
      ? 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {demoConfigured ? (
          <a
            href={PROJECT_LINKS.liveDemoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={demoButtonClass}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            Live Demo
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              setNotice(
                `Live Demo URL placeholder (${PROJECT_LINKS.liveDemoPlaceholder}): set VITE_LIVE_DEMO_URL in your environment or update src/config/projectLinks.ts once published.`,
              )
            }
            className={demoButtonClass}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            Live Demo
            <ExternalLink className="w-3 h-3 shrink-0" />
          </button>
        )}

        {repoConfigured ? (
          <a
            href={PROJECT_LINKS.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={repoButtonClass}
          >
            <FolderGit2 className="w-3.5 h-3.5 shrink-0" />
            GitHub Repository
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              setNotice(
                `GitHub Repository placeholder (${PROJECT_LINKS.githubRepoPlaceholder}): set VITE_GITHUB_REPO_URL in your environment or update src/config/projectLinks.ts after pushing to GitHub.`,
              )
            }
            className={repoButtonClass}
          >
            <FolderGit2 className="w-3.5 h-3.5 shrink-0" />
            GitHub Repository
            <ExternalLink className="w-3 h-3 shrink-0" />
          </button>
        )}
      </div>

      {notice && (
        <p
          className={`text-xs flex items-start gap-1.5 leading-relaxed ${
            variant === 'dark' ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </p>
      )}
    </div>
  );
}
