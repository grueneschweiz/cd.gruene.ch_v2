@component('mail::message')
Hello {{{ config('app.feedback_recipients') }}}


{{ $user->first_name }} {{ $user->last_name }} \<{{ $user->email }}\>
sent you some feedback for {{ config('app.name') }}. See below.

Have an excellent day
<br>
{{ config('app.name') }}


# Feedback

## Message

{{ $message }}


## Meta

* User agent: {{ $userAgent }}
* App language: {{ $user->lang }}
* User managed by: {{ $user->managedBy->name }}
* Is admin: {{ $user->is_admin ? 'yes' : 'no' }}
@endcomponent
