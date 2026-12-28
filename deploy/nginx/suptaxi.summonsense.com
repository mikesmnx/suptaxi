server {
    listen 80;
    listen [::]:80;
    server_name suptaxi.summonsense.com;

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/suptaxi.summonsense.com/acme;
        try_files $uri =404;
    }

    location / {
        return 301 https://suptaxi.summonsense.com$request_uri;
    }
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name suptaxi.summonsense.com;

    ssl_certificate /etc/letsencrypt/live/suptaxi.summonsense.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/suptaxi.summonsense.com/privkey.pem;

    root /var/www/suptaxi.summonsense.com/current;
    index index.html;
    server_tokens off;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types application/javascript text/javascript text/css application/json image/svg+xml;

    # Vite fingerprints these files. HTML and public/ files keep stable names.
    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location ~ /\. {
        return 404;
    }

    location / {
        try_files $uri $uri/ =404;
        add_header Cache-Control "no-cache";
    }
}
