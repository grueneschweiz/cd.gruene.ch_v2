<?php

namespace Tests\Feature\Mail;

use App\Mail\PendingApproval;
use App\User;
use Database\Seeders\RootSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PendingApprovalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RootSeeder::class);
        app()->setLocale('de');
    }

    private function render(): string
    {
        $applicant = factory(User::class)->create();

        return (new PendingApproval($applicant, ['Canton']))->render();
    }

    public function testCampaignHintShownWithFeature()
    {
        config(['app.features.campaign_post' => true]);

        $this->assertStringContainsString('Wahlkampf-Posts erstellen', $this->render());
    }

    public function testCampaignHintHiddenWithoutFeature()
    {
        config(['app.features.campaign_post' => false]);

        $html = $this->render();

        $this->assertStringNotContainsString('Wahlkampf-Posts', $html);
        $this->assertStringContainsString('Berechtigungen für die richtigen Logos', $html);
    }
}
