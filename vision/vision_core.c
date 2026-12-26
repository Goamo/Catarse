#include <stdint.h>
#include <stddef.h>

/* Catarse Vision Core 0.1
 * Tiny, fixed-shape INT8 MLP inference kernel.
 * Input: 16x16 grayscale pixels, normalized to [0, 1].
 * Network: 256 -> 24 (ReLU) -> 6 logits.
 * No heap, libc, GPU, threads, or platform-specific APIs.
 */
#define INPUT_COUNT 256
#define HIDDEN_COUNT 24
#define CLASS_COUNT 6
#define MODEL_VERSION 1

static int8_t weights_1[HIDDEN_COUNT * INPUT_COUNT];
static int32_t bias_1[HIDDEN_COUNT];
static int8_t weights_2[CLASS_COUNT * HIDDEN_COUNT];
static int32_t bias_2[CLASS_COUNT];
static float input_buffer[INPUT_COUNT];
static float hidden_buffer[HIDDEN_COUNT];
static float output_buffer[CLASS_COUNT];

/* Exported offsets let JS copy compact model data without malloc. */
uint32_t vision_model_version(void) { return MODEL_VERSION; }
uint32_t vision_input_count(void) { return INPUT_COUNT; }
uint32_t vision_hidden_count(void) { return HIDDEN_COUNT; }
uint32_t vision_class_count(void) { return CLASS_COUNT; }
uint32_t vision_model_bytes(void) {
  return (uint32_t)(sizeof(weights_1) + sizeof(bias_1) + sizeof(weights_2) + sizeof(bias_2));
}
uint32_t vision_weights_1_ptr(void) { return (uint32_t)(uintptr_t)weights_1; }
uint32_t vision_bias_1_ptr(void) { return (uint32_t)(uintptr_t)bias_1; }
uint32_t vision_weights_2_ptr(void) { return (uint32_t)(uintptr_t)weights_2; }
uint32_t vision_bias_2_ptr(void) { return (uint32_t)(uintptr_t)bias_2; }
uint32_t vision_input_ptr(void) { return (uint32_t)(uintptr_t)input_buffer; }
uint32_t vision_output_ptr(void) { return (uint32_t)(uintptr_t)output_buffer; }

void vision_reset_model(void) {
  for (uint32_t i = 0; i < HIDDEN_COUNT * INPUT_COUNT; ++i) weights_1[i] = 0;
  for (uint32_t i = 0; i < HIDDEN_COUNT; ++i) bias_1[i] = 0;
  for (uint32_t i = 0; i < CLASS_COUNT * HIDDEN_COUNT; ++i) weights_2[i] = 0;
  for (uint32_t i = 0; i < CLASS_COUNT; ++i) bias_2[i] = 0;
}

/* Copies one 16x16 grayscale image into the inference input buffer. */
int32_t vision_set_input(const float *pixels, uint32_t count) {
  if (!pixels || count != INPUT_COUNT) return -1;
  for (uint32_t i = 0; i < INPUT_COUNT; ++i) {
    float value = pixels[i];
    if (value < 0.0f) value = 0.0f;
    if (value > 1.0f) value = 1.0f;
    input_buffer[i] = value;
  }
  return 0;
}

/* INT8 weights use symmetric scale 1/127; accumulators are INT32. */
int32_t vision_infer(void) {
  for (uint32_t h = 0; h < HIDDEN_COUNT; ++h) {
    int32_t acc = bias_1[h];
    const int8_t *row = &weights_1[h * INPUT_COUNT];
    for (uint32_t i = 0; i < INPUT_COUNT; ++i) {
      int32_t q = (int32_t)(input_buffer[i] * 127.0f + 0.5f);
      acc += q * (int32_t)row[i];
    }
    /* ReLU. Bias and dot product share the quantized accumulator domain. */
    if (acc < 0) acc = 0;
    hidden_buffer[h] = (float)acc / (127.0f * 127.0f);
  }

  for (uint32_t c = 0; c < CLASS_COUNT; ++c) {
    int32_t acc = bias_2[c];
    const int8_t *row = &weights_2[c * HIDDEN_COUNT];
    for (uint32_t h = 0; h < HIDDEN_COUNT; ++h) {
      int32_t q = (int32_t)(hidden_buffer[h] * 127.0f + 0.5f);
      acc += q * (int32_t)row[h];
    }
    output_buffer[c] = (float)acc / (127.0f * 127.0f);
  }
  return 0;
}

uint32_t vision_memory_bytes(void) {
  return (uint32_t)(sizeof(weights_1) + sizeof(bias_1) + sizeof(weights_2) + sizeof(bias_2) +
                    sizeof(input_buffer) + sizeof(hidden_buffer) + sizeof(output_buffer));
}
