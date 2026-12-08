# relay worker

Source of the relay Worker that queues ad jobs for the render workflow.

Deploy path: Cloudflare Workers Builds, connected to this repository, watch path `worker/`.
A push that touches `worker/` deploys the Worker; a push that only touches the page does not.

Before the first build, set the real KV namespace id for the `JOBS` binding in
`wrangler.toml` (Cloudflare dashboard -> the Worker -> Settings -> Bindings). Secrets are
Worker secrets, not repository secrets: nothing secret belongs in this folder.

Builds run from this directory; the Worker name in wrangler.toml must match ad-studio-relay in the dashboard.
