"""Generate a cryptographically secure SECRET_KEY for Plug415."""
import secrets
import sys


def generate_secret(nbytes: int = 48) -> str:
    return secrets.token_urlsafe(nbytes)


if __name__ == "__main__":
    key = generate_secret()
    print(key)
    if "--write-env" in sys.argv:
        from pathlib import Path

        root = Path(__file__).resolve().parent.parent
        env_example = root / ".env.example"
        env_file = root / ".env"
        if env_file.exists():
            text = env_file.read_text(encoding="utf-8")
            lines = []
            replaced = False
            for line in text.splitlines():
                if line.startswith("SECRET_KEY="):
                    lines.append(f"SECRET_KEY={key}")
                    replaced = True
                else:
                    lines.append(line)
            if not replaced:
                lines.append(f"SECRET_KEY={key}")
            env_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        elif env_example.exists():
            text = env_example.read_text(encoding="utf-8")
            text = text.replace(
                "SECRET_KEY=replace-with-a-cryptographically-secure-random-secret-key",
                f"SECRET_KEY={key}",
            )
            env_file.write_text(text, encoding="utf-8")
        print(f"Updated {env_file} with a new SECRET_KEY.")
