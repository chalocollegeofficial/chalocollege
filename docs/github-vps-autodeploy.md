# Automatic GitHub deployment to the existing VPS

The **Platform checks** workflow runs on pull requests and pushes to `render-free` and `main`. Only a successful default production-branch (`main`) run can call **Deploy Aao College VPS**. Development branch pushes are checked; merging into `main` publishes the verified production revision. The deployment job checks that its commit is still the newest production commit, serializes deployments, and never cancels an active deployment halfway through a release.

## One-time activation

This pipeline is implemented in source. It is not active until its VPS receiver and GitHub secrets are installed and an actual successful workflow deployment is verified.

1. Generate a dedicated Ed25519 CI key privately. Put only its public key on the VPS; never commit either key or put the private key in a public upload.
2. With the existing authorized administrator connection, stage this repository's `scripts/deploy_vps.py` and `scripts/install_vps_autodeploy.py` together. Review them and run:

   ```sh
   sudo python3 scripts/install_vps_autodeploy.py \
     --public-key /private/staging/aaocollege-ci.pub \
     --guard scripts/verify_existing_site.py
   ```

   Stage `verify_existing_site.py` too and use its actual staging path. The read-only guard is copied into Aao College's own operations directory. It preserves the original Nginx checksum baseline, verifies the native PostgreSQL 16 cluster and existing website, and never edits Zennext configuration. The historical guard remains untouched. The installer and receiver additionally capture service process/start state and PostgreSQL configuration hashes before each operation and require the same state afterwards. A legitimate service restart between deployments does not require pinning an obsolete process ID forever; a change during deployment blocks success.

3. Add these secrets to `chalocollegeofficial/chalocollege` (or its `aaocollege-production` environment):

   | Secret | Value |
   | --- | --- |
   | `AAOCOLLEGE_VPS_HOST` | Verified existing VPS hostname or IP |
   | `AAOCOLLEGE_VPS_USER` | `aaocollege-ci` |
   | `AAOCOLLEGE_VPS_SSH_KEY` | Dedicated CI private key |
   | `AAOCOLLEGE_VPS_KNOWN_HOSTS` | Previously verified SSH host-key entry; do not blindly replace a changed host key |

   Set variable `AAOCOLLEGE_VPS_PORT` only if SSH uses a port other than 22. The workflow uses strict host-key checking and passes secrets through environment variables into private runner-temporary files.

4. Merge the reviewed PR into `main`, or manually run **Platform checks** on that branch. Verify the workflow result, the immutable release under `/srv/aaocollege/releases/<full-commit>`, the deployment receipt, live pages and the existing-site guard. A GitHub commit alone is not evidence of deployment.

The CI SSH key has a forced command with forwarding and PTY disabled. Its dedicated account can run only the root-owned receiver with no arguments through sudo. No SSH daemon, Nginx or unrelated-site service restart is required. Routine deployment never modifies the installed receiver, approved Compose file or preservation guard; those infrastructure changes require explicit installation/review.

## What each deployment does

- Receive `git archive` for the checked commit, verify the checksum and enforce upload/file limits. Refuse traversal paths, symlinks, devices, duplicate paths and private environment/cache material.
- Require the uploaded Compose configuration to match the approved Aao College configuration. Keep host ports, networks, volumes and the `aaocollege` project isolated from Zennext.
- Run the existing-site guard, build only the two Aao College images using the existing dedicated builder, and stop that builder afterwards.
- Save and verify an Aao College PostgreSQL dump. Record fingerprints of existing protected application records without exposing their contents.
- Switch Aao College's release link and its release-tag setting, restart only its backend/worker/web containers, and retain the same database container. Verify the requested image IDs, public pages, robots, sitemap and preservation guard.
- On failure, return the code/container release to the previous version. Never restore PostgreSQL automatically over incoming student data. Keep migrations backward compatible; an incompatible migration requires operator review using the retained backup.
- Start the existing Aao College IndexNow job after a successful deployment. Its receipts must be checked separately: a notification is not proof that Bing indexed a URL. Google URL Inspection requests remain a separate Search Console operation.

Receipts, configuration backups, database dumps and integrity snapshots remain private under `/srv/aaocollege`. The receiver runs no uploaded host shell script and performs no global Docker cleanup, volume deletion, database recreation or proxy reconfiguration.

Local boundary tests: `python -m unittest discover -s scripts/tests -v`. These tests validate source boundaries and integrity handling; the actual Docker/SSH rollout still needs to be verified on the target VPS.

The CI runner is pinned to Ubuntu 24.04 and uses its preinstalled Google Chrome through Playwright's `chrome` channel. Tests still launch an isolated browser profile. This avoids waiting on a second operating-system/browser installation for every commit; a missing browser fails explicitly. The verification job has a 25-minute limit.
