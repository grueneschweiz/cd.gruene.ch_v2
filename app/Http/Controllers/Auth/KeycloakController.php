<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\RedirectResponse;
use Vizir\KeycloakWebGuard\Controllers\AuthController;
use Vizir\KeycloakWebGuard\Facades\KeycloakWeb;

class KeycloakController extends AuthController
{
    /**
     * Redirect to the Keycloak registration page.
     *
     * The package's register() builds the URL with a state parameter but
     * never stores that state in the session. The callback then fails with
     * "Invalid state" after a successful registration.
     */
    public function register(): RedirectResponse
    {
        $url = KeycloakWeb::getRegisterUrl();
        KeycloakWeb::saveState();

        return redirect($url);
    }
}
