/**
 * Publishes dist/ to the gh-pages branch, which is what GitHub Pages serves.
 *
 *   npm run deploy
 *
 * Why a branch and not a GitHub Actions workflow: creating `.github/workflows/`
 * needs a token with the `workflow` scope, and the local `gh` login only has
 * `repo`. If you'd rather have CI build on every push, run
 * `gh auth refresh -s workflow` and the Actions route becomes available.
 *
 * This uses a throwaway git worktree so your working directory is never
 * touched — no branch switching, no stashing.
 */

import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const BRANCH = 'gh-pages'

const git = (args, cwd = ROOT) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

if (!existsSync(DIST) || readdirSync(DIST).length === 0) {
  console.error('dist/ is empty — run `npm run build` first.')
  process.exit(1)
}

const worktree = mkdtempSync(join(tmpdir(), 'ghpages-'))

try {
  const remoteHasBranch = git(['ls-remote', '--heads', 'origin', BRANCH]) !== ''

  if (remoteHasBranch) {
    git(['fetch', 'origin', BRANCH])
    git(['worktree', 'add', worktree, '-B', BRANCH, `origin/${BRANCH}`])
  } else {
    // Orphan branch: the published site shares no history with the source.
    git(['worktree', 'add', '--detach', worktree])
    git(['checkout', '--orphan', BRANCH], worktree)
    git(['rm', '-rf', '--quiet', '.'], worktree).catch?.(() => {})
  }

  // Clear everything except .git, then copy the fresh build in.
  for (const entry of readdirSync(worktree)) {
    if (entry !== '.git') rmSync(join(worktree, entry), { recursive: true, force: true })
  }
  cpSync(DIST, worktree, { recursive: true })

  // Stops GitHub Pages running the output through Jekyll, which would drop any
  // file or folder beginning with an underscore.
  writeFileSync(join(worktree, '.nojekyll'), '')

  git(['add', '-A'], worktree)

  const status = git(['status', '--porcelain'], worktree)
  if (!status) {
    console.log('No changes to publish — gh-pages is already up to date.')
  } else {
    const sha = git(['rev-parse', '--short', 'HEAD'])
    git(['-c', 'user.name=deploy', '-c', 'user.email=deploy@local',
      'commit', '-q', '-m', `Deploy ${sha}`], worktree)
    git(['push', '-q', 'origin', BRANCH], worktree)
    console.log(`Published dist/ to ${BRANCH} (source ${sha}).`)
  }
} finally {
  git(['worktree', 'remove', '--force', worktree])
}
