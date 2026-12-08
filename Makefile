.PHONY: help install api mobile test check sources
help:      ## list commands
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-10s %s\n", $$1, $$2}'
install:   ## install API + mobile dependencies
	npm run install:all
api:       ## run the API with auto-reload on :5000
	npm run dev:api
mobile:    ## start the Expo dev server
	npm run dev:mobile
test:      ## run every test suite
	npm test
check:     ## data validation + type-check
	npm run check:data && npm run typecheck
sources:   ## live-check every news source (needs internet)
	npm run verify:sources
