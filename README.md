# Starving Streamers

Starving Streamers is a platform built to support streamers with privacy-first authentication, interactive chatbot redemptions, and creator-focused community features.

## Core Features

- **Creator & Community Support:** Tools designed to help streamers engage their audience and manage community interactions seamlessly.
- **Stream Integration:** Connects with streaming platforms to power live alerts, rewards, and interactive viewer experiences.
- **Modular Architecture:** Built for reliability, transparency, and easy configuration by streamers and moderators.

## OAuth Privacy

We take streamer and viewer privacy seriously:

- **Minimal Scopes:** Only the minimum required OAuth permissions are requested to operate enabled features.
- **Token Security:** OAuth access and refresh tokens are handled securely and are never exposed publicly or shared with unauthorized third parties.
- **User Control:** Streamers can revoke OAuth access at any time directly from their streaming platform's connected apps settings.
- **No Unnecessary Data Retention:** Personal data is not sold or mined; only essential session and configuration data needed for the service to function is stored.

## Chatbot Redemption

- **Interactive Rewards:** Viewers can redeem channel points, loyalty currency, or chat commands directly through the integrated chatbot.
- **Automated Verification:** Redemptions are validated in real time against streamer-configured rules, cooldowns, and eligibility requirements.
- **Instant Feedback:** Chat acknowledgments and stream alerts keep viewers informed without exposing private fulfillment details.

## Blind Fulfillment Flow

- **Privacy-Preserving Delivery:** Viewers and creators never exchange personal shipping addresses, legal names, or payment details directly.
- **Tokenized Redemption:** Upon redemption, a single-use fulfillment token or secure claim link is generated for the eligible viewer.
- **Decoupled Processing:** Delivery details are submitted directly to the fulfillment provider or encrypted vault and purged once order dispatch is confirmed.
- **Status Tracking:** Streamers receive anonymized fulfillment status updates (e.g., pending, dispatched, delivered) without seeing sensitive recipient data.

## Project Structure

```text
starving-streamers/
├── config/
│   └── .env.example
├── src/
│   ├── bot/
│   ├── oauth/
│   └── fulfillment/
├── tests/
├── .gitignore
├── LICENSE
└── README.md
```

## Getting Started

1. Copy `config/.env.example` to `.env` and fill in your streaming platform OAuth credentials, chatbot configuration, and fulfillment provider keys.
2. Configure your desired OAuth scopes and reward redemption rules.
3. Start the application and connect your channel.

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
