<template>
  <div class="page">
    <PageHeader
      eyebrow="知识资产"
      icon="Collection"
      title="我的知识库"
      description="上传文档后会自动解析、切分并向量化，随后即可在 AI 问答中被检索与引用。"
    >
      <template #actions>
        <el-button :disabled="isUploading" @click="refreshList">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button type="primary" :loading="isUploading" :disabled="!fileList?.length" @click="uploadFile">
          <el-icon><Upload /></el-icon>开始上传
        </el-button>
      </template>
    </PageHeader>

    <!-- 上传区 -->
    <section class="card upload-card">
      <el-upload
        class="uploader"
        drag
        multiple
        v-model:file-list="fileList"
        :auto-upload="false"
        v-loading="isUploading"
      >
        <div class="uploader__icon">
          <el-icon><UploadFilled /></el-icon>
        </div>
        <div class="uploader__title">拖拽文件到这里，或 <em>点击选择文件</em></div>
        <div class="uploader__sub">支持 PDF、Word、Markdown、Excel、TXT 等格式，单文件最大 100MB</div>
      </el-upload>
    </section>

    <!-- 文档列表 -->
    <section class="card">
      <div class="card__head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><Files /></el-icon>文档列表
            <span class="count-pill">{{ storeFileTotal }}</span>
          </p>
          <p class="card__subtitle">已入库文档可用于问答检索</p>
        </div>
        <div class="toolbar__right">
          <el-input
            v-model="queryFileDto.fileName"
            placeholder="按文件名搜索"
            clearable
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-button type="primary" plain @click="handleSearch">搜索</el-button>
        </div>
      </div>

      <div class="bulk-bar" v-if="selectedFiles.length">
        <span class="bulk-bar__count">已选择 {{ selectedFiles.length }} 项</span>
        <div class="bulk-bar__actions">
          <el-button size="small" plain type="primary" @click="batchDownload">
            <el-icon><Download /></el-icon>批量下载
          </el-button>
          <el-button size="small" plain type="danger" @click="batchDelete">
            <el-icon><Delete /></el-icon>批量删除
          </el-button>
          <el-button size="small" text @click="selectedFiles = []">取消选择</el-button>
        </div>
      </div>

      <div class="table-wrap">
        <el-table
          :data="storeFileData"
          v-loading="isLoading"
          @selection-change="handleSelectionChange"
          row-key="id"
        >
          <el-table-column type="selection" width="46" />
          <el-table-column label="序号" width="64">
            <template #default="scope">
              <span class="text-tertiary">{{ (queryFileDto.page - 1) * queryFileDto.pageSize + scope.$index + 1 }}</span>
            </template>
          </el-table-column>
          <el-table-column label="文件名" min-width="320">
            <template #default="{ row }">
              <div class="file-cell">
                <span class="file-cell__badge">{{ fileExt(row.fileName) }}</span>
                <span class="file-cell__name" :title="row.fileName">{{ row.fileName }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="上传时间" width="170">
            <template #default="{ row }">
              <span class="text-muted">{{ formatDate(row.createTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="170">
            <template #default="{ row }">
              <span class="text-muted">{{ formatDate(row.updateTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openFilePreview(row)">下载</el-button>
              <el-button link type="danger" @click="deleteStoreFile(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <div class="empty-state__icon"><el-icon><FolderOpened /></el-icon></div>
              <p>还没有文档，上传第一份资料开始构建知识库</p>
            </div>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          v-model:current-page="queryFileDto.page"
          v-model:page-size="queryFileDto.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="storeFileTotal"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { type UploadUserFile, ElMessage, ElMessageBox } from "element-plus";
import { uploadFileApi, queryFileApi, deleteFileApi, downloadFileApi } from "@/api/KnowHubApi";
import { StoreFile } from "@/api/data";
import { QueryFileDto } from "@/api/dto";
import { format } from "date-fns";
import PageHeader from "@/components/PageHeader.vue";

const storeFileData = ref<StoreFile[]>([]);
const queryFileDto = ref<QueryFileDto>({ page: 1, pageSize: 10, fileName: "" });
const isUploading = ref(false);
const isLoading = ref(false);
const storeFileTotal = ref(0);
const selectedFiles = ref<any[]>([]);
const fileList = ref<UploadUserFile[]>();

const formatDate = (time: Date | string) => {
  if (!time) return "—";
  return format(new Date(time), "yyyy-MM-dd HH:mm");
};

/** 文件后缀徽标 */
const fileExt = (name: string) => {
  const ext = (name.split(".").pop() || "").toUpperCase();
  return ext.length > 4 ? ext.slice(0, 4) : ext || "DOC";
};

const loadStoreFileData = () => {
  isLoading.value = true;
  const params = { ...queryFileDto.value };
  queryFileApi(params)
    .then((res) => {
      if (res.code == 0) {
        const data = res.data;
        storeFileTotal.value = data.total ?? 0;
        storeFileData.value = data.records;
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    })
    .finally(() => {
      isLoading.value = false;
    });
};

const refreshList = () => loadStoreFileData();

const handleSearch = () => {
  queryFileDto.value.page = 1;
  loadStoreFileData();
};

const uploadFile = () => {
  const files: File[] = [];
  fileList.value?.forEach((e) => {
    files.push(e.raw as File);
  });
  if (files.length === 0) {
    ElMessage({ type: "warning", message: "请先选择要上传的文件" });
    return;
  }

  const maxSize = 100 * 1024 * 1024;
  for (const file of files) {
    if (file.size > maxSize) {
      ElMessage({ type: "error", message: `文件 ${file.name} 超过了最大上传大小限制 (100MB)` });
      return;
    }
  }

  isUploading.value = true;
  uploadFileApi(files)
    .then((res) => {
      if (res.data.code == 0) {
        ElMessage({ type: "success", message: res.data.data });
        fileList.value = [];
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.data.message });
      }
    })
    .catch((err) => {
      console.error(err);
      ElMessage({ type: "error", message: err });
    })
    .finally(() => {
      isUploading.value = false;
    });
};

const deleteStoreFile = (e: any) => {
  ElMessageBox.confirm(`确定要删除「${e.fileName}」吗？删除后不可恢复。`, "删除文档", {
    confirmButtonText: "删除",
    cancelButtonText: "取消",
    type: "warning",
    confirmButtonClass: "el-button--danger",
  })
    .then(() => {
      deleteFileApi({ ids: e.id })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            loadStoreFileData();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err });
        });
    })
    .catch(() => {});
};

const openFilePreview = (e: any) => {
  downloadFileApi({ ids: e.id })
    .then((res) => {
      if (res.code == 0) {
        ElMessage({ type: "success", message: res.data });
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    });
};

const handleSizeChange = (val: number) => {
  queryFileDto.value.pageSize = val;
  loadStoreFileData();
};

const handleCurrentChange = (val: number) => {
  queryFileDto.value.page = val;
  loadStoreFileData();
};

const handleSelectionChange = (selection: any[]) => {
  selectedFiles.value = selection;
};

const batchDelete = () => {
  if (selectedFiles.value.length === 0) return;
  ElMessageBox.confirm(`确定要删除选中的 ${selectedFiles.value.length} 份文件吗？`, "批量删除", {
    confirmButtonText: "删除",
    cancelButtonText: "取消",
    type: "warning",
    confirmButtonClass: "el-button--danger",
  })
    .then(() => {
      const ids: number[] = selectedFiles.value.map((file) => file.id);
      deleteFileApi({ ids })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            selectedFiles.value = [];
            loadStoreFileData();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err });
        });
    })
    .catch(() => {});
};

const batchDownload = () => {
  if (selectedFiles.value.length === 0) return;
  const ids: number[] = selectedFiles.value.map((file) => file.id);
  downloadFileApi({ ids })
    .then((res) => {
      if (res.code == 0) {
        ElMessage({ type: "success", message: res.data });
        selectedFiles.value = [];
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    });
};

onMounted(() => {
  loadStoreFileData();
});
</script>

<style scoped>
.upload-card {
  padding: 18px 20px 20px;
}
.uploader :deep(.el-upload) {
  width: 100%;
}
.uploader :deep(.el-upload-dragger) {
  width: 100%;
  padding: 30px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.uploader__icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--brand-50);
  color: var(--brand-600);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  margin-bottom: 10px;
}
.uploader__title {
  font-size: 14px;
  color: var(--text-regular);
}
.uploader__title em {
  font-style: normal;
  color: var(--brand-600);
  font-weight: 550;
  cursor: pointer;
}
.uploader__sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-tertiary);
}

.count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 11.5px;
  font-weight: 600;
}

.search-input {
  width: 220px;
}

.bulk-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 12px 16px 0;
  padding: 9px 14px;
  border-radius: var(--radius-sm);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
}
.bulk-bar__count {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--brand-700);
}
.bulk-bar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.file-cell__badge {
  flex-shrink: 0;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--brand-600);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  border-radius: 5px;
  padding: 3px 5px;
  min-width: 34px;
  text-align: center;
}
.file-cell__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-primary);
}
</style>
