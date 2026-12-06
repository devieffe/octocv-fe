#!/bin/sh

# Keep the local Django server available while this task is running. If another
# local runserver already owns port 8000, monitor it and take over if it exits.
set -u

cd "$(dirname "$0")/.."

python_bin="${PWD}/.venv/bin/python"
server_url="http://127.0.0.1:8000/"

while :; do
  if curl --silent --output /dev/null --max-time 2 "$server_url"; then
    echo "Django is already responding at ${server_url}; monitoring it."
    while curl --silent --output /dev/null --max-time 2 "$server_url"; do
      sleep 3
    done
    echo "Django stopped responding; restarting it."
  fi

  echo "Starting Django at ${server_url}."
  "$python_bin" manage.py runserver 127.0.0.1:8000 --noreload
  exit_code=$?
  echo "Django exited with code ${exit_code}; retrying in 5 seconds."
  sleep 5
done
