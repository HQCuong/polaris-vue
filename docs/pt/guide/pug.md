---
title: Shopify Polaris no Vue 3 com templates Pug
description: Escreva componentes do polaris-vue-elements em componentes de arquivo único do Vue com <template lang="pug"> — props, v-model, eventos e slots nomeados em Pug, e lint dos templates com o ESLint.
---

# Usando templates Pug {#using-pug-templates}

Os wrappers são componentes Vue comuns, então funcionam em `<template lang="pug">` do mesmo jeito
que em templates HTML: props, `v-model`, eventos e slots nomeados valem igualmente.

## Configuração {#setup}

O compilador de componentes de arquivo único do Vue compila templates Pug assim que o pacote
`pug` está instalado:

```sh
npm install -D pug
```

Mais nada muda: mantenha o script de runtime do Polaris no `index.html` e a opção `isCustomElement`
para as tags `s-*` de [Primeiros passos](./getting-started).

## Exemplo {#example}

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

## Do HTML ao Pug {#from-html-to-pug}

| Em um template HTML | Em Pug |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

As [peculiaridades conhecidas](./quirks) continuam valendo: props do tipo número ainda precisam de
bind (`:rows="3"`), e o slot `primary-action` do `SModal` continua aceitando apenas um botão com
`variant="primary"`.

## Lint de templates Pug {#linting-pug-templates}

O ESLint com o eslint-plugin-vue não faz lint de `<template lang="pug">` sozinho. O
[`eslint-plugin-pug-vue`](https://pug-lint.dev/pt/?ref=polaris-vue-elements) executa suas regras
`vue/*` nos templates Pug e adiciona regras que corrigem indentação, blocos de atributos e aspas
com `eslint --fix`:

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

Com `flat/recommended`, a regra `vue/attribute-hyphenation` reporta nomes de atributos em camelCase,
como `commandFor`, tanto em Pug quanto em HTML. Escreva `command-for` (os wrappers aceitam as duas
formas) ou desative a regra. Veja a
[documentação do eslint-plugin-pug-vue](https://pug-lint.dev/pt/guide/getting-started?ref=polaris-vue-elements)
para as regras, a configuração do editor e o uso com oxlint.
