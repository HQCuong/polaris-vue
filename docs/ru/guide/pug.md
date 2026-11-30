---
title: Shopify Polaris в Vue 3 с шаблонами Pug
description: Пишите компоненты polaris-vue-elements в однофайловых компонентах Vue с <template lang="pug"> — props, v-model, события и именованные слоты в Pug, а также линтинг шаблонов с ESLint.
---

# Использование шаблонов Pug {#using-pug-templates}

Обёртки — обычные компоненты Vue, поэтому в `<template lang="pug">` они работают так же, как в
HTML-шаблонах: props, `v-model`, события и именованные слоты переносятся без изменений.

## Настройка {#setup}

Компилятор однофайловых компонентов Vue компилирует шаблоны Pug, как только установлен пакет
`pug`:

```sh
npm install -D pug
```

Больше ничего не меняется: оставьте скрипт среды выполнения Polaris в `index.html` и опцию
`isCustomElement` для тегов `s-*` из раздела [Начало работы](./getting-started).

## Пример {#example}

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

## От HTML к Pug {#from-html-to-pug}

| В HTML-шаблоне | В Pug |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

[Известные особенности](./quirks) действуют без изменений: props числового типа по-прежнему нужно
привязывать (`:rows="3"`), а слот `primary-action` у `SModal` по-прежнему принимает только одну
кнопку с `variant="primary"`.

## Линтинг шаблонов Pug {#linting-pug-templates}

ESLint с eslint-plugin-vue сам не линтит `<template lang="pug">`.
[`eslint-plugin-pug-vue`](https://pug-lint.dev/ru/?ref=polaris-vue-elements) запускает ваши правила
`vue/*` на шаблонах Pug и добавляет правила, которые исправляют отступы, блоки атрибутов и кавычки
командой `eslint --fix`:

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

С `flat/recommended` правило `vue/attribute-hyphenation` сообщает об именах атрибутов в camelCase,
таких как `commandFor`, и в Pug, и в HTML. Пишите `command-for` (обёртки принимают обе формы) или
отключите правило. Правила, настройку редактора и работу с oxlint смотрите в
[документации eslint-plugin-pug-vue](https://pug-lint.dev/ru/guide/getting-started?ref=polaris-vue-elements).
