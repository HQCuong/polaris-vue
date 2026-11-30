---
title: Shopify Polaris in Vue 3 mit Pug-Templates
description: polaris-vue-elements-Komponenten in Vue-Single-File-Components mit <template lang="pug"> schreiben – Props, v-model, Events und benannte Slots in Pug sowie das Linten der Templates mit ESLint.
---

# Pug-Templates verwenden {#using-pug-templates}

Die Wrapper sind gewöhnliche Vue-Komponenten, daher funktionieren sie in `<template lang="pug">`
genauso wie in HTML-Templates: Props, `v-model`, Events und benannte Slots lassen sich
unverändert übernehmen.

## Einrichtung {#setup}

Der Compiler für Vue-Single-File-Components kompiliert Pug-Templates, sobald das Paket `pug`
installiert ist:

```sh
npm install -D pug
```

Mehr ändert sich nicht: Behalten Sie das Polaris-Runtime-Skript in `index.html` und die Option
`isCustomElement` für `s-*`-Tags aus dem [Einstieg](./getting-started) bei.

## Beispiel {#example}

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SBanner, SButton, SModal, SPage, SSection, SStack, SText, STextArea, STextField } from 'polaris-vue-elements'

const name = ref('')
const notes = ref('')
const modal = useTemplateRef<InstanceType<typeof SModal>>('modal')
</script>

<template lang="pug">
SPage(heading="Settings")
  SSection(heading="Profile")
    SStack(gap="base")
      SBanner(tone="info")
        SText Changes save when you click Save.
      STextField(v-model="name" label="Name")
      STextArea(v-model="notes" label="Notes" :rows="3")
      SButton(command-for="demo-modal" command="--show") Open
      SButton(@click="modal?.$el.showOverlay()") Open from code
  SModal#demo-modal(ref="modal" heading="Demo modal")
    SText Modal content.
    template(#primary-action)
      SButton(variant="primary" command-for="demo-modal" command="--hide") Close
</template>
```

## Von HTML zu Pug {#from-html-to-pug}

| In einem HTML-Template | In Pug |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

Die [bekannten Eigenheiten](./quirks) gelten unverändert: Props vom Typ Number müssen weiterhin
gebunden werden (`:rows="3"`), und der Slot `primary-action` von `SModal` nimmt weiterhin nur
einen Button mit `variant="primary"` an.

## Pug-Templates linten {#linting-pug-templates}

ESLint mit eslint-plugin-vue lintet `<template lang="pug">` nicht von selbst.
[`eslint-plugin-pug-vue`](https://pug-lint.dev/de/?ref=polaris-vue-elements) wendet Ihre
`vue/*`-Regeln auf Pug-Templates an und ergänzt Regeln, die Einrückung, Attributblöcke und
Anführungszeichen mit `eslint --fix` korrigieren:

```sh
npm install -D eslint eslint-plugin-vue vue-eslint-parser eslint-plugin-pug-vue
```

```js
// eslint.config.js
import pluginVue from 'eslint-plugin-vue'
import vuePug from 'eslint-plugin-pug-vue'

export default [
  ...pluginVue.configs['flat/recommended'],
  ...vuePug.configs.recommended,
]
```

Mit `flat/recommended` meldet die Regel `vue/attribute-hyphenation` Attributnamen in camelCase
wie `commandFor`, in Pug genauso wie in HTML. Schreiben Sie `command-for` (die Wrapper
akzeptieren beide Schreibweisen) oder schalten Sie die Regel ab. Regeln, Editor-Einrichtung und
die Verwendung mit oxlint finden Sie in der
[Dokumentation von eslint-plugin-pug-vue](https://pug-lint.dev/de/guide/getting-started?ref=polaris-vue-elements).
