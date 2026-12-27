.PHONY: check lint workflows test hooks site

SITE_FILES := index.html style.css app.mjs remote.mjs sources.mjs flipper.mjs Vizio_XRT136.ir LICENSE

check: lint workflows test $(SITE_FILES)

lint:
	@set -e; for file in *.mjs; do node --check "$$file"; done
	sh -n .githooks/pre-commit

workflows:
	actionlint .github/workflows/*.yml
	zizmor --offline --quiet .github/workflows

test:
	node --test

hooks:
	git config --local core.hooksPath .githooks

site: $(SITE_FILES)
	mkdir -p _site
	cp $(SITE_FILES) _site/
