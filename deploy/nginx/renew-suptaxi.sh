#!/bin/sh
set -eu
if [ "$RENEWED_LINEAGE" = /etc/letsencrypt/live/suptaxi.summonsense.com ]; then
    /usr/sbin/nginx -t && /usr/bin/systemctl reload nginx
fi
