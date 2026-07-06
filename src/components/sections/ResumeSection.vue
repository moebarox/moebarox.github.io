<script setup lang="ts">
import { resume } from '@/content'
</script>

<template>
  <div class="section-resume">
    <p class="section-lede">{{ resume.summary }}</p>
    <p v-if="resume.pdf">
      <a class="button-link" :href="resume.pdf" download>Download resume (PDF)</a>
    </p>

    <h3>Experience</h3>
    <article v-for="job in resume.experience" :key="job.company + job.start" class="job">
      <h4>{{ job.role }} · {{ job.company }}</h4>
      <p class="job-dates">
        {{ job.start }} – {{ job.end ?? 'present' }}
        <template v-if="job.location"> · {{ job.location }}</template>
      </p>
      <ul>
        <li v-for="(h, i) in job.highlights" :key="i">{{ h }}</li>
      </ul>
    </article>

    <h3>Education</h3>
    <ul>
      <li v-for="edu in resume.education" :key="edu.school">
        {{ edu.degree }}, {{ edu.school }} ({{ edu.start }}–{{ edu.end }})
      </li>
    </ul>
  </div>
</template>
