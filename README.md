# tamerpusat.com

My portfolio, in [English](https://tamerpusat.com) and in [Turkish](https://tamerpusat.com/tr.html). It is plain
HTML, CSS and JavaScript, without a framework, a library or a build step. GitHub Pages serves this repository as
it is.

![The preview of the site: name, role and photo on a dark page](assets/og-en.jpg)

To look at it locally, open `index.html` in a browser.

## What is where

| File | What is in it |
|---|---|
| `index.html`, `tr.html` | The page, once per language. What changes in one usually has to change in the other |
| `script.js` | The intro, the navigation and the way sections appear. Without it, the page simply shows everything |
| `interactive.js` | The 30-second summary (`#summary`, `#ozet`), project details, the stack filter, the photos |
| `terminal.js` | The terminal in the footer, and everywhere with <kbd>Ctrl</kbd> <kbd>K</kbd> |
| `selftest.js` | The scenarios with which the site tests itself |
| `cv/` | Shows the CV. The PDFs are in `assets` |

## Adding a project

Copy an `<article class="project-card">` in both pages, with the `<template class="project-detail">` in it, and
change the texts. The terminal, the stack filter and the tests read the projects from the page, so they know about
the new one by themselves.

## The site tests itself

"Run the tests" opens a copy of the page in a sandboxed frame, points and clicks like a person would, and checks what
the page shows. "Break it and test" first puts one of five real defects into the copy, to see whether the tests notice.

## Switched off

A box that shows how a request runs through a pipeline is still here, but not on the page: `pipeline.js`, `race.js` and
`pipeline.css`. To bring it back, remove the two comments that say "Switched off" in `index.html` and `tr.html`.

## Fonts

Inter and JetBrains Mono are under the [SIL Open Font License](assets/fonts).
