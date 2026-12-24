COVERAGE ?= 90
BUDGET ?= 100
BROWSERS ?= chromium firefox webkit
SHELL := bash
recorded = jq --argjson recorded "$$(cat .github/licenses.json 2> /dev/null || echo '{}')" -f .github/recorded.jq
shipped = directory=$$(mktemp -d) && trap 'rm -rf "$$directory"' EXIT && mkdir "$$directory/template-web" && cp package.json package-lock.json .npmrc "$$directory/template-web" && (cd "$$directory/template-web" && npm pkg delete devDependencies && npm install --package-lock-only --ignore-scripts --no-audit --no-fund > /dev/null && npm sbom --package-lock-only --sbom-format cyclonedx)

.PHONY: check setup dev fmt lint test audit lock build sbom

check: lint test audit

setup:
	npm ci
	$(if $(strip $(BROWSERS)),npx --no -- playwright install $(if $(CI),--with-deps) $(BROWSERS))

dev:
	npx --no -- vite

fmt:
	npx --no -- biome check --write

lint:
	npx --no -- biome check --error-on-warnings
	npx --no -- tsc
	npx --no -- tsc -p tsconfig.tools.json
	npx --no -- knip
	$(MAKE) build
	npx --no -- html-validate --max-warnings 0 dist
	size=$$(find dist -type f ! -name '*.map' ! -name licenses.md -exec gzip -c {} + | wc -c) && echo "$$((size)) of $(BUDGET)000 bytes" && test $$size -le $(BUDGET)000

test: build
	npx --no -- vitest run --coverage.thresholds.lines=$(COVERAGE) --coverage.thresholds.branches=$(COVERAGE) --coverage.thresholds.functions=$(COVERAGE)
	npx --no -- playwright test

audit:
	npm audit
	npm audit signatures
	set -o pipefail; $(shipped) | $(recorded) | jq -f .github/licenses.jq

lock:
	npm install --package-lock-only
	npm ci

build:
	npx --no -- vite build

sbom:
	mkdir -p dist-package
	$(shipped) > dist-package/template-web.cdx.json

-include project.mk
