# Frontend Mentor - FX Checker

![Design preview for the FX Checker coding challenge](./preview.jpg)

This is a solution to the [FX Checker challenge on Frontend Mentor](https://www.frontendmentor.io/challenges/foreign-exchange-currency-converter). Frontend Mentor challenges help you improve your coding skills by building realistic projects.

## Welcome! 👋

### Links

- My Solution at : [Vercel](https://foreign-exchange-currency-yehudahason.vercel.app/)

### Built with

- [Next.js](https://nextjs.org/) - React framework

## Author

- Frontend Mentor - [Yehuda Hason](https://www.frontendmentor.io/profile/yehudahason)

## Tests

Install dependencies and run the functional test suite:

```sh
npm ci
npm test -- --run
```

Use `npm test` for watch mode.

The suite covers currency conversion and swapping, currency search and keyboard
selection, historical rates and chart data, multi-currency comparisons,
favorites, conversion logs, local storage, date rollover, and API failures.
Exchange-rate responses are mocked, so tests do not need internet access or API
credentials.

Check TypeScript and linting with:

```sh
npx tsc --noEmit --incremental false
npm run lint
```

## Accessibility

- Tab and Shift+Tab move through interactive controls; Enter or Space activates
  buttons. A skip link goes directly to the converter.
- Currency selectors support arrow keys, search, Enter to select and Escape to
  close. Focus returns to the selector after selection or cancellation.
- Desktop dashboard tabs support Left/Right, Home and End; mobile uses a
  native select menu.
- Chart ranges and favorites announce their pressed state. Historical rates can
  also be read in a native expandable data table.
- Conversion results, loading states, errors and log confirmation are announced
  to assistive technology.
- Removing a row preserves focus. The market ticker stops while keyboard focus
  is inside it, allowing manual scrolling; it also respects reduced-motion
  preferences. Forced-colors preferences are respected.

The functional tests include keyboard/focus assertions and axe-core WCAG
semantic checks in jsdom. Visual contrast and actual screen-reader speech require
manual browser testing.
