<?php

namespace Tests\Feature\Http\Controllers;

use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use Tests\TestCase;
use Vizir\KeycloakWebGuard\Services\KeycloakService;

class KeycloakControllerTest extends TestCase
{
    public function setUp(): void
    {
        parent::setUp();

        config([
            'keycloak-web.base_url' => 'https://sso.example.test',
            'keycloak-web.realm' => 'test',
            'keycloak-web.cache_openid' => false,
        ]);

        $openid = json_encode([
            'authorization_endpoint' => 'https://sso.example.test/realms/test/protocol/openid-connect/auth',
        ]);
        $client = new Client([
            'handler' => HandlerStack::create(new MockHandler([new Response(200, [], $openid)])),
        ]);

        $this->app->instance(KeycloakService::class, new KeycloakService($client));
    }

    public function testRegister_savesStateForCallback()
    {
        $response = $this->get('/register');

        $response->assertRedirect();
        $location = $response->headers->get('Location');
        $this->assertStringContainsString('/protocol/openid-connect/registrations?', $location);

        parse_str(parse_url($location, PHP_URL_QUERY), $query);
        $this->assertNotEmpty($query['state']);
        $response->assertSessionHas(KeycloakService::KEYCLOAK_SESSION_STATE, $query['state']);
    }
}
