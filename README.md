# ルールブック戦争（rulebook-war）

単純なすごろくから始め、プレイヤーが自然な言葉でルールを足していく対戦パーティーゲーム。ルールの解釈と審判は Claude API が担当する。

- 仕様：[docs/design.md](docs/design.md)
- 開発計画：[docs/PLAN.md](docs/PLAN.md)
- 作業ログ：[docs/LOG.md](docs/LOG.md)
- 画面モック：[docs/mock/](docs/mock/)
- セキュリティ：[SECURITY.md](SECURITY.md)（脆弱性の報告）、[docs/security-guidelines.md](docs/security-guidelines.md)（開発者向けガイドライン）

技術構成：React Native（Expo）／Cloudflare Workers・Durable Objects・D1／Claude API
