@echo off
setlocal
pushd "%~dp0"

where pnpm.cmd >nul 2>&1
if errorlevel 1 (
  echo pnpm.cmd nao foi encontrado. Instale o Node.js e o pnpm e tente novamente.
  pause
  popd
  exit /b 1
)

echo Preparando o banco local do PetLembra...
call pnpm.cmd --filter @petlembra/api db:migrate:local
if errorlevel 1 (
  echo Falha ao preparar o banco. Confira a mensagem acima.
  pause
  popd
  exit /b 1
)

start "PetLembra - API" /D "%~dp0" cmd /k "pnpm.cmd dev:api"
start "PetLembra - Web" /D "%~dp0" cmd /k "pnpm.cmd dev:web"

echo.
echo API e site iniciados. Aguarde o site ficar pronto e acesse http://localhost:3000
popd
