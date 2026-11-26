#!/usr/bin/env bash
# Copies the Zite app source into this self-host project and swaps the platform hooks
# for plain TanStack Start + PostgreSQL. Run from anywhere; safe to repeat.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
APP="$ROOT/apps/lasolution"
ADMIN="$ROOT/apps/lasolution-admin"
# In a shipped tarball the Zite sources are absent: src/ is already prepared.
if [ ! -d "$APP/src" ]; then echo "sync: no Zite sources next to selfhost/, using existing src/"; exit 0; fi

rm -rf "$HERE/src" "$HERE/public" "$HERE/components"
cp -r "$APP/src" "$HERE/src"
cp -r "$APP/public" "$HERE/public"
mkdir -p "$HERE/components"
cp -r "$ROOT/packages/components/ui" "$ROOT/packages/components/lib" "$HERE/components/"
[ -d "$ROOT/packages/components/hooks" ] && cp -r "$ROOT/packages/components/hooks" "$HERE/components/"
rm -f "$HERE/src/routeTree.gen.ts"

# Admin panel (from the Zite admin app) under /admin
mkdir -p "$HERE/src/admin/components" "$HERE/src/admin/lib"
cp "$ADMIN/src/components/"*.tsx "$HERE/src/admin/components/"
cp "$ADMIN/src/lib/fmt.ts" "$HERE/src/admin/lib/"
cp "$ADMIN/src/routes/index.tsx" "$HERE/src/routes/admin/index.tsx" 2>/dev/null || { mkdir -p "$HERE/src/routes/admin"; cp "$ADMIN/src/routes/index.tsx" "$HERE/src/routes/admin/index.tsx"; }
# Overlay: self-host-only files (auth, pg-backed admin functions, health, export)
cp -r "$HERE/overlay/src/." "$HERE/src/"

cd "$HERE/src"
# Server functions: zitejs factories -> TanStack createServerFn
for f in $(grep -rl "publicFn\|signedInFn" --include=*.ts --include=*.tsx .); do
  perl -0pi -e "s/(publicFn|signedInFn)\(\{\s*method:\s*'(GET|POST)'\s*,\s*description:\s*(['\"]).*?\3\s*,?\s*\}\)/createServerFn({ method: '\$2' })/gs; s/import \{([^}]*)\} from 'zitejs\/start';/my \$x=\$1; \$x=~s#\\b(publicFn|signedInFn)\\b,?##g; \$x=~s#^\\s*,|,\\s*\$##g; (\$x=~\/\\w\/ ? \"import {\$x} from 'zitejs\/start';\\n\" : '').\"import { createServerFn } from '\@tanstack\/react-start';\"/e" "$f"
done
# Loaders: zite's queryClient.query -> ensureQueryData
grep -rl "queryClient\.query(" . | xargs -r sed -i 's/queryClient\.query(/queryClient.ensureQueryData(/g'
# Admin route paths/imports
sed -i "s#createFileRoute('/')#createFileRoute('/admin/')#; s#'\.\./lib/inquiries\.functions'#'../../admin/lib/inquiries.functions'#; s#'\.\./lib/fmt'#'../../admin/lib/fmt'#; s#'\.\./components/#'../../admin/components/#g" routes/admin/index.tsx
# Root shell: no site header/footer on /admin
perl -0pi -e 's/function Shell\(\) \{/function Shell() {\n  const isAdmin = useRouterState({ select: s => s.location.pathname.startsWith("\/admin") });\n  return isAdmin ? <Outlet \/> : <SiteShell \/>;\n}\n\nfunction SiteShell() {/' routes/__root.tsx
sed -i "s|/api/inquiries.csv|/admin/export.csv|" routes/admin/index.tsx
# Footer: "ورود مدیران" link to the self-hosted admin panel
perl -0pi -e "s#(\{info\('consulting', 'مشاوره انتخاب'\)\})#\$1\n              <li><a className=\"admin-link\" href=\"/admin\" rel=\"nofollow\">ورود مدیران</a></li>#" components/Layout.tsx
echo "sync: done"
