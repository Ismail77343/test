@echo off
cd /d "%~dp0"
set "PATH=%CD%\.runtime;%PATH%"
php artisan serve --host=127.0.0.1 --port=8096 --no-reload