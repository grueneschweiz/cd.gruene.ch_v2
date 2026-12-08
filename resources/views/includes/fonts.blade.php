<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bowlby+One+SC&family=Mada:wght@700&family=Open+Sans&display=swap" rel="stylesheet">
@auth
    <style>
        @font-face {
            font-family: 'SanukFat';
            src: url('{{ route('fonts', 'SanukOT-Fat.otf') }}');
        }

        @font-face {
            font-family: 'SanukBold';
            src: url('{{ route('fonts', 'SanukOT-Bold.otf') }}');
        }

        @font-face {
            font-family: 'SanukRegular';
            src: url('{{ route('fonts', 'SanukOT-Regular.otf') }}');
        }

        {{-- TEST: SanukLight for the campaign subline, remove if not used --}}
        @font-face {
            font-family: 'SanukLight';
            src: url('{{ route('fonts', 'SanukOT-Light.otf') }}');
        }
    </style>
@endauth
