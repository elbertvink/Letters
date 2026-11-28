import { mount } from 'svelte';
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/work-sans/400.css';
import '@fontsource/work-sans/500.css';
import '@fontsource/work-sans/600.css';
import './app.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app') });
