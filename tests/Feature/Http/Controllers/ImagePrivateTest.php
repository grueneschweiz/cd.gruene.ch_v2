<?php

namespace Tests\Feature\Http\Controllers;

use App\Image;
use App\Legal;
use App\User;
use Database\Seeders\RootSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Private images (e.g. campaign posts of candidates) must only be visible to
 * their owner (and super admins).
 */
class ImagePrivateTest extends TestCase
{
    use RefreshDatabase;

    private const PNG = 'data:application/octet-stream;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAMAAADXqc3KAAAAA3NCSVQICAjb4U/gAAAACXBIWXMAAACmAAAApgHdff84AAAAGXRFWHRTb2Z0d2FyZQB3d3cuaW5rc2NhcGUub3Jnm+48GgAAAMBQTFRF//////9V/79A/8wz/99A/9VA/89A/+lQ/+dN/+NO/+VO/+VR/+ZQ/+ZR/+VQ/+ZQ/+ZP/+ZR/+dQ/9dA/9hC/+ZQ/9dB/+dQ/+dQ/+FL/9dA/9dA/9dC/9tF/9tF/99J/99I/9dB/9hD/9dB/9hC/9hD/9lD/tZB/+NN/tZA/uNO/9dB/9dB/+ZQ/+VP/9dB/NA//9dB/+ZQtNJGvMZDxbhAzqs90qU826w83K4877w+770++M1E/NBA/9dB/+ZQfYTn/wAAADN0Uk5TAAMEBQgMECMrLjFFRmhtcHF7f4eIj5GSk6nGysrOz9bX2drb4ODi8PHy8/X5+fv8/v7+6tieJQAAAS5JREFUKFN9UldzwmAMEyEQKIQSymjYe+/1QQDp//+rPpAS6LXVk0+6s2zZwB0WAM8Li2d0inFnsXDixc4rn9iw7EpumZtExGZyKXvOlS/5K87tt/dMKOS0LdXIptQk659SLhRSW6lF9qU+2ZK2qbC/XZI04Gi5HHEgqWQnAFidzbzWlsbr2/V6W4+ldm2+6VhAkSSHUwVnY86BpkOS/AAQL69Iri/GHI/GXNYkV+U4AMf1G93J7WQO+/3BnG6TbsN3HcBbSNLyao773W5/NNelJC28vwU4rt/sj6JWo37Td53IPLibB5F5kSQHYwUnY06BxoNwXKvHWbX1vGCrOmPPApCM/Ywklvw/ROSkSv0ReyWKPZtPPx8qnc/igd9PCwC972fovfKwARQKYQEAX2+6R0mYkO06AAAAAElFTkSuQmCC';

    public function setUp(): void
    {
        parent::setUp();

        $this->seed(RootSeeder::class);
    }

    private function enabledUser(array $attributes = []): User
    {
        return factory(User::class)->create(array_merge(['enabled' => true], $attributes));
    }

    private function privateFinal(User $owner, string $background = Image::BG_CUSTOM): Image
    {
        return factory(Image::class)->create([
            'user_id'     => $owner->id,
            'type'        => Image::TYPE_FINAL,
            'background'  => $background,
            'original_id' => null,
            'private'     => true,
        ]);
    }

    /**
     * Upload a file and return the meta data payload to store it.
     */
    private function uploadAndPrepare(User $user, array $attributes): array
    {
        $filename = 'Image007.png';

        $this->actingAs($user)
             ->postJson('/api/1/files/images', [
                 'base64data' => self::PNG,
                 'part'       => 0,
                 'filename'   => $filename,
             ])
             ->assertStatus(200);

        return array_merge([
            'background' => Image::BG_CUSTOM,
            'type'       => Image::TYPE_FINAL,
            'logo_id'    => null,
            'keywords'   => 'Jane Doe',
            'filename'   => $filename,
            'bleed'      => 35,
            'resolution' => 300,
        ], $attributes);
    }

    public function testGetFinalImages__excludesPrivate()
    {
        $user = $this->enabledUser();

        $public         = factory(Image::class)->create(['type' => Image::TYPE_FINAL]);
        $privateCustom  = $this->privateFinal($this->enabledUser());
        // a gradient image is "completed" without legal. make sure it is the
        // private flag that hides it, not a missing legal.
        $privateGradient = $this->privateFinal($this->enabledUser(), Image::BG_GRADIENT);

        $this->actingAs($user)
             ->get('/api/1/images/final')
             ->assertStatus(200)
             ->assertJsonFragment(['id' => $public->id])
             ->assertJsonMissing(['id' => $privateCustom->id])
             ->assertJsonMissing(['id' => $privateGradient->id]);
    }

    public function testGetFinalImages__excludesOwnPrivate()
    {
        $owner   = $this->enabledUser();
        $private = $this->privateFinal($owner, Image::BG_GRADIENT);

        $this->actingAs($owner)
             ->get('/api/1/images/final')
             ->assertStatus(200)
             ->assertJsonMissing(['id' => $private->id]);
    }

    public function testGetImage__privateOthers__403()
    {
        $private = $this->privateFinal($this->enabledUser(), Image::BG_GRADIENT);
        $other   = $this->enabledUser();

        $this->actingAs($other)->get("/api/1/images/{$private->id}")->assertStatus(403);
        $this->actingAs($other)->get("/api/1/files/images/{$private->id}")->assertStatus(403);
        $this->actingAs($other)->get("/api/1/files/images/{$private->id}/thumbnail")->assertStatus(403);
    }

    public function testGetImage__privateOwner__200()
    {
        $owner   = $this->enabledUser();
        $private = $this->privateFinal($owner);

        $this->actingAs($owner)
             ->get("/api/1/images/{$private->id}")
             ->assertStatus(200)
             ->assertJsonFragment(['private' => true])
             ->assertJsonFragment(['shareable' => false]);

        $this->actingAs($owner)->get("/api/1/files/images/{$private->id}")->assertStatus(200);
    }

    public function testGetImage__privateSuperAdmin__200()
    {
        $private = $this->privateFinal($this->enabledUser());
        $admin   = $this->enabledUser(['super_admin' => true]);

        $this->actingAs($admin)->get("/api/1/images/{$private->id}")->assertStatus(200);
    }

    public function testPostImage__privateFinalWithoutOriginal__201()
    {
        $user = $this->enabledUser();
        $data = $this->uploadAndPrepare($user, ['private' => true, 'original_id' => null]);

        $response = $this->actingAs($user)->postJson('/api/1/images', $data);

        $response->assertStatus(201)
                 ->assertJsonFragment(['private' => true]);
        $this->assertDatabaseHas('images', [
            'id'      => $response->json('id'),
            'private' => 1,
        ]);
    }

    public function testPostImage__privateFinalOmittedOriginal__201()
    {
        $user = $this->enabledUser();
        $data = $this->uploadAndPrepare($user, ['private' => true]);

        $this->actingAs($user)->postJson('/api/1/images', $data)->assertStatus(201);
    }

    public function testPostImage__publicFinalWithoutOriginal__422()
    {
        $user = $this->enabledUser();
        $data = $this->uploadAndPrepare($user, ['original_id' => null]);

        $this->actingAs($user)
             ->postJson('/api/1/images', $data)
             ->assertStatus(422)
             ->assertJsonValidationErrors(['original_id']);
    }

    public function testPostImage__privateRaw__422()
    {
        $user = $this->enabledUser();
        $data = $this->uploadAndPrepare($user, [
            'type'    => Image::TYPE_RAW,
            'private' => true,
        ]);
        unset($data['bleed'], $data['resolution']);

        $this->actingAs($user)
             ->postJson('/api/1/images', $data)
             ->assertStatus(422)
             ->assertJsonValidationErrors(['private']);
    }

    public function testPostImage__default__notPrivate()
    {
        $user = $this->enabledUser();
        $data = $this->uploadAndPrepare($user, ['background' => Image::BG_GRADIENT]);

        $response = $this->actingAs($user)->postJson('/api/1/images', $data);

        $response->assertStatus(201);
        $this->assertDatabaseHas('images', [
            'id'      => $response->json('id'),
            'private' => 0,
        ]);
    }

    public function testPutImage__makePublic__422()
    {
        $owner   = $this->enabledUser();
        $private = $this->privateFinal($owner, Image::BG_GRADIENT);

        $this->actingAs($owner)
             ->putJson("/api/1/images/{$private->id}", ['private' => false])
             ->assertStatus(422)
             ->assertJsonValidationErrors(['private']);
    }

    public function testPutImage__makePrivate__422()
    {
        $owner  = $this->enabledUser();
        $public = factory(Image::class)->create([
            'user_id' => $owner->id,
            'type'    => Image::TYPE_FINAL,
        ]);

        $this->actingAs($owner)
             ->putJson("/api/1/images/{$public->id}", ['private' => true])
             ->assertStatus(422)
             ->assertJsonValidationErrors(['private']);
    }

    public function testPutImage__unchangedPrivate__200()
    {
        $owner   = $this->enabledUser();
        $private = $this->privateFinal($owner, Image::BG_GRADIENT);

        $this->actingAs($owner)
             ->putJson("/api/1/images/{$private->id}", ['private' => true])
             ->assertStatus(200);
    }

    public function testStats__countsPrivate()
    {
        $owner = $this->enabledUser(['super_admin' => true]);
        $this->privateFinal($owner);
        factory(Image::class)->create([
            'user_id' => $owner->id,
            'type'    => Image::TYPE_FINAL,
        ]);

        $this->actingAs($owner)
             ->get("/api/1/users/{$owner->id}/stats")
             ->assertStatus(200)
             ->assertJsonFragment(['image_count' => 2]);
    }

    public function testShareable__privateRawIsNeverShareable()
    {
        $image = factory(Image::class)->create(['type' => Image::TYPE_RAW]);
        factory(Legal::class)->create(['image_id' => $image->id, 'shared' => true]);
        $image->refresh();

        $this->assertTrue($image->isShareable());

        $image->private = true;
        $this->assertFalse($image->isShareable());
    }
}
