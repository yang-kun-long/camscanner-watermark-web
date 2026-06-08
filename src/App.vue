<template>
  <main class="shell">
    <section class="workspace">
      <div class="masthead">
        <p class="eyebrow">本地处理 · 不上传文件</p>
        <h1>扫描全能王去水印</h1>
        <p class="intro">
          拖入带右下角扫描全能王标记的 PDF，浏览器会逐页擦除固定水印区域并重新生成 PDF。
        </p>
      </div>

      <label
        class="dropzone"
        :class="{ active: isDragging, busy: status === 'working' }"
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="handleDrop"
      >
        <input type="file" accept="application/pdf,.pdf" @change="handlePick" />
        <span class="drop-icon">PDF</span>
        <strong>{{ selectedFile ? selectedFile.name : '把 PDF 拖到这里' }}</strong>
        <small>也可以点击选择文件；处理完成后会生成 “-去水印.pdf”。</small>
      </label>

      <div class="controls">
        <button class="primary" :disabled="!selectedFile || status === 'working'" @click="processFile">
          {{ status === 'working' ? '处理中...' : '开始去水印' }}
        </button>
        <button :disabled="status === 'working'" @click="reset">清空</button>
      </div>

      <div v-if="message" class="message" :class="status">{{ message }}</div>

      <div v-if="status === 'working' || progress.percent" class="progress-block">
        <div class="progress-meta">
          <span>页面 {{ progress.pageNumber || 0 }} / {{ progress.totalPages || 0 }}</span>
          <span>{{ progress.percent || 0 }}%</span>
        </div>
        <div class="progress-bar">
          <i :style="{ width: `${progress.percent || 0}%` }"></i>
        </div>
      </div>
    </section>

    <aside class="result-panel">
      <div class="panel-head">
        <span>输出</span>
        <strong>{{ pages.length }} 页</strong>
      </div>

      <div v-if="pdfBlob" class="download-stack">
        <button class="download" @click="downloadPdf">下载去水印 PDF</button>
        <button @click="downloadAllImages">逐页下载 JPG</button>
      </div>

      <div v-if="pages.length" class="preview-list">
        <article v-for="page in pages" :key="page.pageNumber" class="page-card">
          <img :src="page.dataUrl" :alt="`第 ${page.pageNumber} 页预览`" />
          <div>
            <span>第 {{ page.pageNumber }} 页</span>
            <button @click="downloadImage(page)">下载 JPG</button>
          </div>
        </article>
      </div>

      <div v-else class="empty">
        <span class="empty-mark">右下</span>
        <p>处理后的页面会显示在这里。</p>
      </div>
    </aside>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import {
  buildOutputName,
  downloadBlob,
  removeCamScannerWatermark,
} from './pdfWatermark.js'

const selectedFile = ref(null)
const isDragging = ref(false)
const status = ref('idle')
const message = ref('')
const progress = ref({})
const pages = ref([])
const pdfBlob = ref(null)
const outputName = ref('')

function chooseFile(file) {
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    status.value = 'error'
    message.value = '请选择 PDF 文件。'
    return
  }
  selectedFile.value = file
  status.value = 'idle'
  message.value = ''
  pages.value = []
  pdfBlob.value = null
  outputName.value = buildOutputName(file.name)
  progress.value = {}
}

function handleDrop(event) {
  isDragging.value = false
  chooseFile(event.dataTransfer.files?.[0])
}

function handlePick(event) {
  chooseFile(event.target.files?.[0])
}

async function processFile() {
  if (!selectedFile.value) return

  status.value = 'working'
  message.value = '正在读取 PDF 并擦除右下角水印区域。'
  pages.value = []
  pdfBlob.value = null

  try {
    const result = await removeCamScannerWatermark(selectedFile.value, {
      onProgress: (value) => {
        progress.value = value
      },
    })
    pages.value = result.pages
    pdfBlob.value = result.pdfBlob
    outputName.value = result.outputName
    status.value = 'done'
    message.value = `处理完成，共 ${result.pages.length} 页。`
  } catch (error) {
    status.value = 'error'
    message.value = error instanceof Error ? error.message : '处理失败。'
  }
}

function downloadPdf() {
  if (pdfBlob.value) {
    downloadBlob(pdfBlob.value, outputName.value)
  }
}

function downloadImage(page) {
  fetch(page.dataUrl)
    .then((response) => response.blob())
    .then((blob) => downloadBlob(blob, `${outputName.value.replace(/\.pdf$/i, '')}-${page.pageNumber}.jpg`))
}

function downloadAllImages() {
  pages.value.forEach((page, index) => {
    window.setTimeout(() => downloadImage(page), index * 150)
  })
}

function reset() {
  selectedFile.value = null
  status.value = 'idle'
  message.value = ''
  progress.value = {}
  pages.value = []
  pdfBlob.value = null
  outputName.value = ''
}
</script>
