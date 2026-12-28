# SUP Taxi production

The [deployment workflow](../.github/workflows/deploy.yml) publishes pushes to
`main` at https://suptaxi.summonsense.com/. To redeploy the current revision,
run **Deploy SUP Taxi** on `main` in GitHub Actions. Older revisions are rejected.

The workflow uses Node 22, runs the Chrome launch tests, packages the files
inside `dist/`, and tests the receiver against that archive. Run `npm run build`
and `npm test` locally for the complete game suite. The standalone HTML file,
test screenshots, and server scripts are excluded from the site.

The archive stays on the runner. Restrict the `production` environment to
`main`. Only the publish step receives its four GitHub Actions secrets.

| Secret | Value |
| --- | --- |
| `SUPTAXI_DEPLOY_HOST` | SSH hostname or IPv4 address |
| `SUPTAXI_DEPLOY_USER` | Dedicated account restricted to the publish command |
| `SUPTAXI_DEPLOY_KEY` | Private SSH key for that account |
| `SUPTAXI_HOST_KEY` | Verified public SSH host key, including its type and base64 data |

Verify the host key through a trusted channel before setting it. The workflow
requires an exact match and checks the live HTML and JavaScript after deployment.

## Server layout

- The nginx site in `/etc/nginx/sites-available/suptaxi.summonsense.com` serves
  `/var/www/suptaxi.summonsense.com/current`, a link to `releases/current`.
- `publish.py` is installed as `/usr/local/bin/suptaxi-publish`. The receiver
  checks the archive checksum, file types and game entry point, then switches
  `releases/current` atomically. The five latest builds and initial preview remain.
- For a new host, run `sudo bash install.sh "$DEPLOY_USER"` once with the
  deployment public key in `deploy.pub` alongside `publish.py`.
- The Certbot webroot is `/var/www/suptaxi.summonsense.com/acme`. The renewal
  hook in `/etc/letsencrypt/renewal-hooks/deploy/suptaxi.summonsense.com`
  tests and reloads nginx after certificate renewal.

Changes to server scripts and nginx configuration require a separate administrator
update on the host. The workflow only publishes static game files.

## Rollback

When no deployment is running, sign in with an administrator account and
inspect the releases. Set `DEPLOY_USER` to the deployment account name.

```sh
cd /var/www/suptaxi.summonsense.com/releases
readlink current
ls -lt
```

Set `release` to an existing release directory name, or `preview` for the
original holding page. Switch the link as the deployment account.

```sh
test -f "$release/index.html" &&
  sudo -u "$DEPLOY_USER" ln -s "$release" .rollback &&
  sudo -u "$DEPLOY_USER" mv -Tf .rollback current
curl -fsSI https://suptaxi.summonsense.com/
```

The next successful deployment replaces the rollback. Revert the affected
commit on `main` for a lasting fix.
