$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath (Join-Path $PSScriptRoot 'web')
try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue) -or [int](node -p "process.versions.node.split('.')[0]") -lt 24) {
        throw 'Install Node.js 24 or later. See README.md.'
    }
    if (-not (Test-Path -LiteralPath 'node_modules/.bin/vite.cmd') -or
        -not (Test-Path -LiteralPath 'node_modules/three/package.json') -or
        -not (Test-Path -LiteralPath 'node_modules/@types/three/package.json')) {
        npm.cmd ci --ignore-scripts --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'npm ci failed' }
    }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Three.js + React build failed' }
    npm.cmd run start
} finally {
    Pop-Location
}
