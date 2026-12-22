FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html/
RUN rm -f /usr/share/nginx/html/nginx.conf
# nginx workers run as an unprivileged user; normalise mode bits so the image
# is readable regardless of the umask used when the source tree was written
RUN chmod -R a+rX /usr/share/nginx/html/

EXPOSE 80
