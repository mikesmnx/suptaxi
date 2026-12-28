# SUP Taxi production

The [deployment workflow](../.github/workflows/deploy.yml) publishes pushes to
`main` at https://suptaxi.summonsense.com/. To redeploy the current revision,
run **Deploy SUP Taxi** on `main` in GitHub Actions. Older revisions are rejected.

The workflow uses Node 22, runs the Chrome launch tests, packages the files
inside `dist/`, and tests the receiver against that archive. Run `npm run build`
and `npm test` locally for the complete game suite. The standalone HTML file,
test screenshots, and server scripts are excluded from the site.

The archive stays on the runner. The production environment is restricted to
`main` and only the publish step receives the key.
`SUPTAXI_DEPLOY_KEY` is the environment secret for the forced SSH command on
`suptaxi-deploy@167.99.102.215`. The workflow pins the host key. It checks the
live HTML and entry script against the archive after switching releases.

## Server layout

- The nginx site in `/etc/nginx/sites-available/suptaxi.summonsense.com` serves
  `/var/www/suptaxi.summonsense.com/current`, a link to `releases/current`.
- `publish.py` is installed as `/usr/local/bin/suptaxi-publish`. The receiver
  checks the archive checksum, file types and game entry point, then switches
  `releases/current` atomically. The five latest builds and initial preview remain.
- The root-owned key restriction lives in `/var/lib/suptaxi/.ssh/authorized_keys`.
  `install.sh` was used once with the public key in `deploy.pub`.
- The Certbot webroot is `/var/www/suptaxi.summonsense.com/acme`. The renewal
  hook in `/etc/letsencrypt/renewal-hooks/deploy/suptaxi.summonsense.com`
  tests and reloads nginx after certificate renewal.

Changes to server scripts and nginx configuration require a separate administrator
update on the Droplet. The workflow only publishes static game files.

## Rollback

When no deployment is running, SSH as `mikesm` and inspect the releases.

```sh
cd /var/www/suptaxi.summonsense.com/releases
readlink current
ls -lt
```

Set `release` to an existing release directory name, or `preview` for the
original holding page. Switch the link as the deployment account.

```sh
test -f "$release/index.html" &&
  sudo -u suptaxi-deploy ln -s "$release" .rollback &&
  sudo -u suptaxi-deploy mv -Tf .rollback current
curl -fsSI https://suptaxi.summonsense.com/
```

The next successful deployment replaces the rollback. Revert the affected
commit on `main` for a lasting fix.
