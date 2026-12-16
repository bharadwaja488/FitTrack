# Allow the five independent dashboard reads to overlap while waiting on MySQL.
# Gunicorn loads this file from the backend working directory.
threads = 5
