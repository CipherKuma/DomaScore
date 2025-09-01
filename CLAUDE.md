CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

AT SESSION END:
1. Update PROGRESS_REPORT.md with your results
2. Run all Playwright tests and report results
3. Document any blockers or issues
4. Specify what the next session needs