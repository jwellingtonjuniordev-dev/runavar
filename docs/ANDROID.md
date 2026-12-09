# Aplicativo Android

O app Android é o próprio jogo do navegador, aberto em tela cheia por uma **Trusted Web Activity**: sem barra de endereço, com ícone na tela inicial, e pronto para a Google Play. Toda atualização do servidor chega ao app na hora, sem publicar outra versão.

## Uma vez só: chave de assinatura

No seu computador (precisa do Java), crie a chave:

```bash
keytool -genkeypair -v -keystore android.keystore -alias runavar -keyalg RSA -keysize 2048 -validity 10000
```

Guarde esse arquivo e as senhas. Sem eles, não dá para publicar atualizações do app.

Depois, no GitHub, abra **Settings → Secrets and variables → Actions** e crie estes três segredos:

| Segredo | Valor |
|---|---|
| `ANDROID_KEYSTORE_B64` | O conteúdo de `base64 -w0 android.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | A senha da chave |
| `ANDROID_KEY_PASSWORD` | A senha do alias (normalmente a mesma) |

## Gerar o app

1. Em **Actions → Android → Run workflow**, informe o domínio do jogo.
2. No fim, baixe o artefato **runavar-android**. Ele traz dois arquivos:
   - `app-release-signed.apk`: instala direto no celular. Ative "instalar apps desconhecidos".
   - `app-release-bundle.aab`: é o arquivo enviado à Google Play Console.

## Tirar a barra do navegador (Digital Asset Links)

Para o Android confiar no site e abrir sem barra, publique o arquivo `https://SEU-DOMINIO/.well-known/assetlinks.json`, com a impressão SHA-256 da chave.

- Para ver a impressão: `keytool -list -v -keystore android.keystore -alias runavar`
- O servidor do Runavar já entrega esse arquivo. Basta criar `server/assetlinks.json` com o conteúdo abaixo, trocando a impressão pela sua:

```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "com.runavar.jogo",
               "sha256_cert_fingerprints": ["AA:BB:...:FF"] } }]
```

Se o app for publicado na Google Play com a assinatura gerenciada por ela, acrescente também a impressão que aparece em **Play Console → Integridade do app**.
