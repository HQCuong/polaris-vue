<script setup lang="ts">
// Type-only fixture: checked by `vue-tsc --build` (tsconfig.vitest.json), never run.
// It pins the v-model types of the wrappers: each takes the type of the prop that
// overrides.ts binds, and a wrapper without a mapping takes no v-model.
import { ref } from 'vue'
import { SButton, SCheckbox, SChoiceList, SNumberField, SSelect, STextField } from '../index'

const text = ref('')
const count = ref(0)
const checked = ref(false)
const values = ref<string[]>([])
const amount = ref<number | string>(0)
const maybe = ref<string | null>(null)
const picked = ref<string[] | null>(null)
</script>

<template>
  <STextField v-model="text" label="Text" />
  <STextField v-model.trim.lazy="text" label="Trimmed" />
  <SSelect v-model="text" label="Select" />
  <SCheckbox v-model="checked" label="Check" />
  <SChoiceList v-model="values" label="Choices" />

  <!-- .number: the ref holds a number, or the string when the field does not parse -->
  <SNumberField v-model.number="amount" label="Amount" />
  <STextField v-model.number.lazy="amount" label="Amount" />

  <!-- A ref that starts empty as null: null resets the field like undefined -->
  <STextField v-model="maybe" label="Maybe" />
  <SChoiceList v-model="picked" label="Picked" />

  <!-- @vue-expect-error SButton has no v-model -->
  <SButton v-model="text">Button</SButton>
  <!-- @vue-expect-error STextField models a string, not a number -->
  <STextField v-model="count" label="Count" />
  <!-- @vue-expect-error .number still gives '' for an empty field: the ref is number | string -->
  <SNumberField v-model.number="count" label="Count" />
  <!-- @vue-expect-error SCheckbox models a boolean -->
  <SCheckbox v-model="text" label="Check" />
  <!-- @vue-expect-error SChoiceList models a string[] -->
  <SChoiceList v-model="text" label="Choices" />
  <!-- @vue-expect-error .trim applies to string models only -->
  <SCheckbox v-model.trim="checked" label="Check" />
</template>
