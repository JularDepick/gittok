<div align="center">

# gitok

[![Version](https://img.shields.io/badge/Version-0.1.0-green)](https://github.com/JularDepick/gitok)
[![Copyright](https://img.shields.io/badge/Copyright-JularDepick-0066AA)](./COPYRIGHT)
[![License](https://img.shields.io/badge/License-Apache--2.0-yellow)](./LICENSE)

[简体中文](./README.md) |
**[English]**

</div>

---

gitok is a static web application for browsing open-source projects on GitHub. It presents curated projects in a card-based stream, with channel and category browsing, project and creator search, likes, collections, following, theme options, and local data backup and restore.

## Features

- Recommended, popular, daily, fun, and following channels
- AI, creative, tools, and resources categories
- Project search, project details, and creator pages
- Likes, collections, and following
- Light, dark, and system themes
- Recommendation preferences and local backup and restore

## Data and runtime

The site is a pure frontend static application. At runtime it reads same-site data and does not call the upstream site directly. Project data is refreshed daily and published to GitHub Pages.

Upstream data source: [Chestnuts-Sisyphus/gittok](https://github.com/Chestnuts-Sisyphus/gittok)

## Development

See [site/README.md](./site/README.md) for the source layout, build, and deployment instructions.

## Copyright and license

Copyright &copy; 2026 JularDepick

This repository is licensed under the [Apache-2.0 License](./LICENSE). Commits with `merge` in their titles and Pages online data follow the [upstream license](https://github.com/Chestnuts-Sisyphus/gittok/blob/master/LICENSE). Online data is not covered by this repository's copyright notice; see [COPYRIGHT](./COPYRIGHT).
