# Imagery
_Easily generate images in the corporate design of the swiss 
[GREENS](https://gruene.ch) and the [young greens](https://jungegruene.ch)._

## What?
This tools aims to provide a simple way to generate images conforming the 
corporate design rules. It's designed to be so simple to use, that no further 
instructions are needed and no corporate design rules can be broken.

### Why?
Not everybody has the software and skills to create corporate design images on 
his own. And it's not everybody's hobby to learn all the rules of the corporate 
design.


## Contributing ...
... is cool, simple and helps to make the 🌍 a better place 🤩

### Getting started
1. Install [Docker Engine](https://docs.docker.com/engine/install/) with the
   [compose plugin](https://docs.docker.com/compose/install/). The scripts use
   `docker compose`, not the old `docker-compose`.
   On Linux:
   - Add your user to the `docker` group (`sudo usermod -aG docker $USER`) and
     **reboot**. Logging out is often not enough, as the desktop session keeps the
     old groups. Check with `id` that `docker` is listed.
   - Your user should have uid/gid 1000. The containers run as uid 1000 and
     the repo is bind-mounted, so any other uid causes permission problems.
2. Clone this repo `git clone https://github.com/grueneschweiz/cd.gruene.ch_v2`
3. `cd` into the folder containing the repo
4. Add the proprietary files (see below), as the tests and image generation
   rely on them.
5. Execute `bash install.sh` and have a ☕️ while it installs.
6. Update the `.env` with your Keycloak settings (`KEYCLOAK_*`). You can't log in
   without them. Ask admin at gruene dot ch for the credentials.
7. Visit [localhost:3000/](http://localhost:3000/) and log in. On your first
   login you'll be asked to register, which creates your user.
8. Enable your account via [phpMyAdmin](http://localhost:8010): in the `users`
   table, set `enabled` to 1 (and `super_admin` to 1 if you need admin rights).

#### Proprietary files
The corporate design font Sanuk is proprietary, and so are the InDesign
template bundles for the logo, which use it. They are never committed (`*.otf`
is ignored by git).

- **Core developers** get them from the encrypted bundle in the repo: ask for
  `proprietary.key` and unpack it as described in
  [`proprietary.tar.gz.enc`](#proprietarytargzenc).
- **Everyone else** needs a licensed copy of Sanuk. If you've got one, we can
  provide you the logo template bundles.

They go here:
```
storage
  |-- app
      |-- fonts
      |   |-- SanukOT-Bold.otf
      |   |-- SanukOT-Fat.otf
      |   |-- SanukOT-Light.otf
      |   |-- SanukOT-Regular.otf
      |-- vector_logo_templates
          |-- gruene
              |-- ...
          |-- gruene-les-vertes
              |-- ...
          |-- les-vertes
              |-- ...
```

### The Stack
Using a Lamp stack on docker, the tool is built with [Laravel](https://laravel.com/).
The frontend is built with [VueJS](https://vuejs.org/) and the image processing 
is done with the [canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
element. It's all bundled by [Webpack](https://webpack.js.org/) using 
[Laravel Mix](https://laravel-mix.com/). Have a look at the `package.json`
if you want to dig deeper. [Browsersync](https://browsersync.io/) (which is
provided by Laravel Mix) acts as reverse proxy in front of the app container. 

### Tooling
#### Docker Cheat Sheet
- Start up: `docker compose up -d`
- Shut down: `docker compose stop`
- Execute CLI commands (enter container): `docker exec -it imagery bash`. 
  Use `exit` to escape the container.

#### PHPUnit
All tests are based on PHPUnit. It may be used as follows:
1. Make sure your containers are up and running.
2. Run `docker exec -it imagery vendor/bin/phpunit`.

#### phpstan
The static analysis tool phpstan (with larastan) is used to check the code. It may be used as follows:
- With baseline (mirrors CI): `docker exec -it imagery vendor/bin/phpstan analyse --memory-limit=2G`
- Without baseline (see all errors): `docker exec -it imagery vendor/bin/phpstan analyse -c phpstan-config.neon --memory-limit=2G`

To regenerate the baseline after intentionally fixing or accepting errors:
`docker exec -it imagery vendor/bin/phpstan analyse -c phpstan-config.neon --generate-baseline phpstan-baseline.neon --memory-limit=2G`

#### MySQL
Use the handy [phpMyAdmin](http://localhost:8010) or access the mysql CLI using
`docker exec -it imagery_mysql bash -c 'mysql -u${MYSQL_USER} -p${MYSQL_PASSWORD} imagery'` 

#### Node / Yarn / Webpack
The node container is watching the js, css and scss files and building the assets.
- Access the watching container using `docker exec -it imagery_node bash`.
- Get the build output `docker attach imagery_node`.
- Run the JavaScript regression tests using `docker compose run --rm --no-deps -T node npm test`.

#### Composer
The PHP Composer runs directly on the `imagery` container.
- Access it using `docker exec -it imagery composer YOUR_COMPOSER_SUBCOMMAND`.

#### Mailhog
All mail you send out of the application will be caught by Mailhog. Access it
on [localhost:8020](http://localhost:8020)

#### Translations
German, French and English are written directly in the repository. See
[docs/translations.md](docs/translations.md) for where the strings live, the
conventions and the fixed terms.

#### VueJS
The easiest way to debug Vue 2 is to just write `debugger` in the code when needed:
https://v2.vuejs.org/v2/cookbook/debugging-in-vscode.html?redirect=true#Simple-Debugger-Statement

### Login
See the single sign-on docs [docs/sso.md](docs/sso.md).

## Github Actions
We use actions to test the application.

### Testing

See the Github Action [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

#### `proprietary.tar.gz.enc`
The tests rely on the proprietary fonts. Bundle them using the following 
command (executed in the project root):
```
tar -zcv \
    storage/app/fonts \
    storage/app/vector_logo_templates \
    | openssl enc \
      -e -aes256 \
      -md sha512 \
      -pbkdf2 -iter 100000 \
      -pass file:proprietary.key \
      -out proprietary.tar.gz.enc
```
The files will be automatically decrypted by the `Add proprietary files` step (cf. `.github/workflows/ci.yml`).
The key is stored as a 
[repository secret](https://docs.github.com/en/actions/reference/encrypted-secrets#creating-encrypted-secrets-for-a-repository). 

To decrypt and unpack the bundle manually:
```
openssl enc \
    -d -aes256 \
    -md sha512 \
    -pbkdf2 -iter 100000 \
    -pass file:proprietary.key \
    -in proprietary.tar.gz.enc \
    | tar -xzv
```

## More Docs

* Single sign-on [docs/sso.md](docs/sso.md).
* Translations [docs/translations.md](docs/translations.md).
* How to add a logo [docs/logo.md](docs/logo.md).
