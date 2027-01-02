cask "dicta" do
  version "1.5.0"
  sha256 :no_check

  url "https://github.com/sraveshnandan/dicta/releases/download/v#{version}/Dicta-#{version}-arm64.dmg"
  name "Dicta"
  desc "Open-source voice dictation & AI cleanup (Groq Whisper + 100% on-device TinyASR)"
  homepage "https://github.com/sraveshnandan/dicta"

  app "Dicta.app"

  zap trash: [
    "~/Library/Application Support/dicta",
    "~/Library/Preferences/app.dicta.dictation.plist",
    "~/Library/Saved Application State/app.dicta.dictation.savedState",
  ]
end
