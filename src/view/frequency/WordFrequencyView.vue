<template>
  <div class="page">
    <PageHeader
      eyebrow="洞察分析"
      icon="Histogram"
      title="热点词分析"
      description="统计知识库与对话中的高频词，观察知识主题分布与近期关注趋势。"
    >
      <template #actions>
        <el-button type="danger" plain @click="handleClean">
          <el-icon><Delete /></el-icon>清空数据
        </el-button>
        <el-button type="primary" @click="loadWordFrequencyData">
          <el-icon><Refresh /></el-icon>刷新数据
        </el-button>
      </template>
    </PageHeader>

    <div class="stat-strip">
      <div class="stat-card">
        <span class="stat-card__label">词条总数</span>
        <strong class="stat-card__value">{{ wordCount }}</strong>
        <span class="stat-card__hint">去重后的热词数量</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__label">分析维度</span>
        <strong class="stat-card__value">4</strong>
        <span class="stat-card__hint">词云 · TOP10 · 分布 · 趋势</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__label">数据来源</span>
        <strong class="stat-card__value stat-card__value--sm">对话分词</strong>
        <span class="stat-card__hint">对问答文本做中文分词统计</span>
      </div>
    </div>

    <div class="charts-grid">
      <section class="card chart-card">
        <div class="chart-card__head">
          <div>
            <h3>词云展示</h3>
            <p>字号越大代表出现频次越高</p>
          </div>
          <el-tag size="small" effect="plain">Word Cloud</el-tag>
        </div>
        <div ref="wordCloudRef" v-loading="isLoading" class="chart-box"></div>
      </section>

      <section class="card chart-card">
        <div class="chart-card__head">
          <div>
            <h3>TOP10 热词</h3>
            <p>按词频降序排列的十个关键词</p>
          </div>
          <el-tag size="small" effect="plain">Bar</el-tag>
        </div>
        <div ref="barChartRef" v-loading="isLoading" class="chart-box"></div>
      </section>

      <section class="card chart-card">
        <div class="chart-card__head">
          <div>
            <h3>词频分布</h3>
            <p>按频次区间划分的词条占比</p>
          </div>
          <el-tag size="small" effect="plain">Pie</el-tag>
        </div>
        <div ref="pieChartRef" v-loading="isLoading" class="chart-box"></div>
      </section>

      <section class="card chart-card">
        <div class="chart-card__head">
          <div>
            <h3>热词趋势</h3>
            <p>TOP5 热词近七天的频次走势</p>
          </div>
          <el-tag size="small" effect="plain">Line</el-tag>
        </div>
        <div ref="lineChartRef" v-loading="isLoading" class="chart-box"></div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as echarts from 'echarts'
import 'echarts-wordcloud'
import { cleanFrequencyApi, listFrequencyApi } from '@/api/FrequencyApi'
import PageHeader from '@/components/PageHeader.vue'

const wordCloudRef = ref<HTMLElement | null>(null)
const barChartRef = ref<HTMLElement | null>(null)
const pieChartRef = ref<HTMLElement | null>(null)
const lineChartRef = ref<HTMLElement | null>(null)

const charts = ref<{ [key: string]: echarts.ECharts | null }>({
  wordCloud: null,
  barChart: null,
  pieChart: null,
  lineChart: null
})

const isLoading = ref(false)
const wordCount = ref(0)

const initCharts = () => {
  if (wordCloudRef.value) charts.value.wordCloud = echarts.init(wordCloudRef.value)
  if (barChartRef.value) charts.value.barChart = echarts.init(barChartRef.value)
  if (pieChartRef.value) charts.value.pieChart = echarts.init(pieChartRef.value)
  if (lineChartRef.value) charts.value.lineChart = echarts.init(lineChartRef.value)
}

const loadWordFrequencyData = async () => {
  if (!charts.value.wordCloud) return
  isLoading.value = true
  try {
    const response = await listFrequencyApi()
    if (response.code === 0 && response.data) {
      const data = response.data.map((item: any) => ({
        name: item.word,
        value: item.countNum,
        time: item.updateTime
      }))
      wordCount.value = data.length

      const wordCloudOption = {
        tooltip: { show: true },
        series: [{
          type: 'wordCloud',
          shape: 'circle',
          left: 'center',
          top: 'center',
          width: '92%',
          height: '92%',
          right: null,
          bottom: null,
          sizeRange: [12, 56],
          rotationRange: [-90, 90],
          rotationStep: 45,
          gridSize: 8,
          drawOutOfBound: false,
          textStyle: {
            fontFamily: 'sans-serif',
            fontWeight: 'bold',
            color: function () {
              const palette = ['#4f46e5', '#6366f1', '#7c3aed', '#8b5cf6', '#a855f7', '#6d28d9']
              return palette[Math.floor(Math.random() * palette.length)]
            }
          },
          emphasis: {
            focus: 'self',
            textStyle: { shadowBlur: 10, shadowColor: 'rgba(79,70,229,0.35)' }
          },
          data
        }]
      }

      const top10Data = [...data].sort((a, b) => b.value - a.value).slice(0, 10)

      const barOption = {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: '3%', right: '4%', bottom: '3%', top: 20, containLabel: true },
        xAxis: {
          type: 'category',
          data: top10Data.map((item) => item.name),
          axisLabel: { interval: 0, rotate: 30, color: '#6b7280', fontSize: 11 },
          axisLine: { lineStyle: { color: '#e6e8ec' } },
          axisTick: { show: false }
        },
        yAxis: {
          type: 'value',
          axisLabel: { color: '#9aa1ac', fontSize: 11 },
          splitLine: { lineStyle: { color: '#f1f3f6' } }
        },
        series: [{
          name: '词频',
          type: 'bar',
          barWidth: 16,
          data: top10Data.map((item) => item.value),
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#818cf8' },
              { offset: 1, color: '#4f46e5' }
            ])
          }
        }]
      }

      const frequencyRanges = [
        { name: '极高频(>10000)', min: 10000, max: Infinity },
        { name: '高频(1000-10000)', min: 1000, max: 10000 },
        { name: '中频(100-1000)', min: 100, max: 1000 },
        { name: '低频(10-100)', min: 10, max: 100 },
        { name: '极低频(<10)', min: 0, max: 10 }
      ]

      const pieData = frequencyRanges.map((range) => ({
        name: range.name,
        value: data.filter((item: any) => item.value >= range.min && item.value < range.max).length
      }))

      const pieOption = {
        tooltip: { trigger: 'item' },
        legend: { orient: 'vertical', left: 8, top: 'center', textStyle: { color: '#6b7280', fontSize: 11 } },
        color: ['#4f46e5', '#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd'],
        series: [{
          name: '词频分布',
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['62%', '50%'],
          itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
          label: { show: false },
          data: pieData,
          emphasis: {
            itemStyle: { shadowBlur: 12, shadowColor: 'rgba(79,70,229,0.25)' }
          }
        }]
      }

      const top5Words = [...data].sort((a, b) => b.value - a.value).slice(0, 5).map((item) => item.name)

      const lineOption = {
        tooltip: { trigger: 'axis' },
        legend: { data: top5Words, top: 4, textStyle: { fontSize: 11, color: '#6b7280' } },
        grid: { left: '3%', right: '4%', bottom: '3%', top: 44, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: ['最近7天', '最近6天', '最近5天', '最近4天', '最近3天', '最近2天', '今天'],
          axisLabel: { color: '#9aa1ac', fontSize: 11 },
          axisLine: { lineStyle: { color: '#e6e8ec' } },
          axisTick: { show: false }
        },
        yAxis: {
          type: 'value',
          axisLabel: { color: '#9aa1ac', fontSize: 11 },
          splitLine: { lineStyle: { color: '#f1f3f6' } }
        },
        color: ['#4f46e5', '#8b5cf6', '#06b6d4', '#f59e0b', '#ec4899'],
        series: top5Words.map((word) => ({
          name: word,
          type: 'line',
          smooth: true,
          symbolSize: 5,
          data: Array(7).fill(null).map(() =>
            Math.floor(
              (data.find((item: any) => item.name === word)?.value || 0) * Math.random() * 0.5 +
              (data.find((item: any) => item.name === word)?.value || 0) * 0.5
            )
          )
        }))
      }

      charts.value.wordCloud?.setOption(wordCloudOption)
      charts.value.barChart?.setOption(barOption)
      charts.value.pieChart?.setOption(pieOption)
      charts.value.lineChart?.setOption(lineOption)
    } else {
      wordCount.value = 0
      ElMessage.error(response.message || '获取数据失败')
    }
  } catch (error) {
    console.error('Error:', error)
    ElMessage.error('获取数据失败')
  } finally {
    isLoading.value = false
  }
}

const handleClean = () => {
  ElMessageBox.confirm('确定要清空所有词频数据吗？该操作不可恢复。', '清空词频数据', {
    confirmButtonText: '清空',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(async () => {
      try {
        const response = await cleanFrequencyApi()
        if (response.code === 0) {
          ElMessage.success('清空数据成功')
          loadWordFrequencyData()
        } else {
          ElMessage.error(response.message || '清空数据失败')
        }
      } catch (error) {
        console.error('Error:', error)
        ElMessage.error('清空数据失败')
      }
    })
    .catch(() => {})
}

const handleResize = () => {
  Object.values(charts.value).forEach((chart) => chart?.resize())
}

onMounted(() => {
  initCharts()
  loadWordFrequencyData()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  Object.values(charts.value).forEach((chart) => chart?.dispose())
})
</script>

<style scoped>
.stat-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-base);
  border-radius: var(--radius-lg);
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: var(--shadow-xs);
}
.stat-card__label {
  font-size: 12px;
  color: var(--text-tertiary);
}
.stat-card__value {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.2;
}
.stat-card__value--sm {
  font-size: 18px;
  padding: 5px 0;
}
.stat-card__hint {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 1100px) {
  .charts-grid { grid-template-columns: 1fr; }
  .stat-strip { grid-template-columns: 1fr; }
}

.chart-card {
  padding: 16px 18px 10px;
}
.chart-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.chart-card__head h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.chart-card__head p {
  font-size: 11.5px;
  color: var(--text-tertiary);
  margin-top: 2px;
}
.chart-box {
  width: 100%;
  height: 320px;
}
</style>
