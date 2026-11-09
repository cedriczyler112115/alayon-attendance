<?php

use App\Models\User;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register with firstname, middlename, lastname, email and password', function () {
    $response = $this->post(route('register.store'), [
        'firstname' => 'Juan',
        'middlename' => 'Protacio',
        'lastname' => 'Rizal',
        'email' => 'juan.rizal@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));

    $user = User::where('email', 'juan.rizal@example.com')->first();
    expect($user)->not->toBeNull()
        ->and($user->firstname)->toBe('Juan')
        ->and($user->middlename)->toBe('Protacio')
        ->and($user->lastname)->toBe('Rizal')
        ->and($user->name)->toBe('Juan Protacio Rizal')
        ->and($user->role)->toBe('staff')
        ->and($user->userlevel)->toBe('Staff')
        ->and($user->isStaff())->toBeTrue()
        ->and($user->email_verified_at)->not->toBeNull();

    // Verify user can directly access dashboard without approval or verification barrier
    $dashboardResponse = $this->get(route('dashboard'));
    $dashboardResponse->assertOk();
});

test('new users can register without middlename', function () {
    $response = $this->post(route('register.store'), [
        'firstname' => 'Maria',
        'middlename' => null,
        'lastname' => 'Santos',
        'email' => 'maria.santos@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));

    $user = User::where('email', 'maria.santos@example.com')->first();
    expect($user)->not->toBeNull()
        ->and($user->firstname)->toBe('Maria')
        ->and($user->middlename)->toBeNull()
        ->and($user->lastname)->toBe('Santos')
        ->and($user->name)->toBe('Maria Santos');
});

test('registration fails if required fields are missing', function () {
    $response = $this->post(route('register.store'), [
        'firstname' => '',
        'lastname' => '',
        'email' => 'not-an-email',
        'password' => 'password',
        'password_confirmation' => 'different-password',
    ]);

    $response->assertSessionHasErrors(['firstname', 'lastname', 'email', 'password']);
    $this->assertGuest();
});

test('newly registered accounts always have staff user level even if another role is passed', function () {
    $response = $this->post(route('register.store'), [
        'firstname' => 'Pedro',
        'middlename' => null,
        'lastname' => 'Penduko',
        'email' => 'pedro.penduko@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'admin',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));

    $user = User::where('email', 'pedro.penduko@example.com')->first();
    expect($user)->not->toBeNull()
        ->and($user->role)->toBe('staff')
        ->and($user->userlevel)->toBe('Staff')
        ->and($user->isStaff())->toBeTrue()
        ->and($user->isAdmin())->toBeFalse()
        ->and($user->isHost())->toBeFalse();

    // Verify staff permissions: can access dashboard and attendees, but forbidden from admin-only routes
    $this->actingAs($user)->get(route('dashboard'))->assertOk();
    $this->actingAs($user)->get(route('attendees.index'))->assertOk();
    $this->actingAs($user)->get(route('settings.users.index'))->assertForbidden();
});
