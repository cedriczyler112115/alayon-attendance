<?php

use App\Models\Event;
use App\Models\GuestCategory;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->event = Event::firstOrCreate(
        ['title' => 'Alayon Attendees Table Event'],
        [
            'theme' => 'Unrepresented LGUs Testing',
            'venue' => 'Butuan City',
            'event_date' => now()->toDateString(),
            'status' => 'active',
        ]
    );

    $this->adminUser = User::factory()->admin()->create(['email' => 'admin_table@alayon.gov.ph']);
    $this->hostUser = User::factory()->host()->create(['email' => 'host_table@alayon.gov.ph']);
    $this->staffUser = User::factory()->staff()->create(['email' => 'staff_table@alayon.gov.ph']);
});

test('unauthenticated user is redirected to login', function () {
    $this->get(route('attendees.table'))->assertRedirect(route('login'));
});

test('admin, host, and staff users can all access attendees table', function () {
    $this->actingAs($this->adminUser)
        ->get(route('attendees.table'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('attendees/table')
            ->has('unrepresented')
            ->has('metrics')
            ->has('provinces')
            ->has('categories')
            ->has('events')
            ->has('filters')
        );

    $this->actingAs($this->hostUser)
        ->get(route('attendees.table'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('attendees/table'));

    $this->actingAs($this->staffUser)
        ->get(route('attendees.table'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('attendees/table'));
});

test('attendees table filters by regional scope and entity type', function () {
    $response = $this->actingAs($this->adminUser)
        ->get(route('attendees.table', [
            'scope' => 'caraga',
            'type' => 'cities',
        ]))
        ->assertOk();

    $response->assertInertia(fn (Assert $page) => $page
        ->component('attendees/table')
        ->where('filters.scope', 'caraga')
        ->where('filters.type', 'cities')
    );
});

test('attendees table filters by registration status no_registered and category', function () {
    $category = GuestCategory::first();

    $response = $this->actingAs($this->adminUser)
        ->get(route('attendees.table', [
            'scope' => 'caraga',
            'registration_status' => 'no_registered',
            'category_id' => $category?->id,
        ]))
        ->assertOk();

    $response->assertInertia(fn (Assert $page) => $page
        ->component('attendees/table')
        ->where('filters.registration_status', 'no_registered')
        ->where('filters.category_id', (string) $category?->id)
    );
});

test('attendees table filters by invited_unregistered and no_attendees status', function () {
    $response = $this->actingAs($this->staffUser)
        ->get(route('attendees.table', [
            'scope' => 'caraga',
            'registration_status' => 'invited_unregistered',
        ]))
        ->assertOk();

    $response->assertInertia(fn (Assert $page) => $page
        ->component('attendees/table')
        ->where('filters.registration_status', 'invited_unregistered')
    );

    $response2 = $this->actingAs($this->staffUser)
        ->get(route('attendees.table', [
            'scope' => 'caraga',
            'registration_status' => 'no_attendees',
        ]))
        ->assertOk();

    $response2->assertInertia(fn (Assert $page) => $page
        ->component('attendees/table')
        ->where('filters.registration_status', 'no_attendees')
    );
});

test('attendees table can export to csv with registration status', function () {
    $response = $this->actingAs($this->staffUser)
        ->get(route('attendees.table', [
            'scope' => 'caraga',
            'registration_status' => 'no_registered',
            'export' => 'csv',
        ]))
        ->assertOk();

    $contentType = $response->headers->get('content-type');
    expect($contentType)->toContain('text/csv');

    $disposition = $response->headers->get('content-disposition');
    expect($disposition)->toContain('attachment;');
    expect($disposition)->toContain('attendees-table-');
});
