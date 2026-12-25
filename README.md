# CF Solved Tracker

A browser extension that marks Codeforces problems you have already solved from any of your handles, so you don't solve the same one twice.

## Features

- Banner on the problem page showing which handle solved it, with a submission link
- Badges in the problemset and contest pages: green for the logged-in handle, orange for your other handles
- Recognises problems shared between Div. 1 and Div. 2 rounds
- Option to hide solved problems from the problemset

## Install

First, clone or download this repo.

**Chrome / Chromium / Brave**

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.

**Firefox (temporary, removed on restart)**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select `manifest.json`.

## Usage

Open the extension popup, enter your handles one per line, and click **Save and sync**. New solves sync automatically when you open Codeforces.

## Privacy

No login or password needed. The extension only calls the public Codeforces API, and your data stays in your browser.

---

Unofficial extension, not affiliated with Codeforces.
