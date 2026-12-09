/* global afterEach */
// The snackbar is app-wide state; clear it so one test's message (and its hide timer) never leaks into the next.
afterEach(() => require('./src/components/ui/snackbar').hideSnackbar());
