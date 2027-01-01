import { t } from './i18n';
import type { Language } from './language';

/** A flashcard set that comes with the app: one topic, words of one level. */
export interface DeckSet {
  /** Written into the reward log (`f` lines in rewards.ts), so it never changes. */
  id: string;
  name: string;
  level: number;
  /** One character for the cover. */
  glyph: string;
  wordIds: string[];
}

const set = (id: string, name: string, level: number, glyph: string, words: string): DeckSet => ({ id, name, level, glyph, wordIds: words.split(' ') });

/** Only these earn XP: decks learners make themselves don't, so nobody can make a one-card deck for points. */
export const DECK_SETS: Record<Language, DeckSet[]> = {
  zh: [
    set('hsk1-people', t('Family and people'), 1, '家', '家人 爸爸 妈妈 哥哥 姐姐 弟弟 妹妹 儿子 女儿 孩子 朋友 男朋友 女朋友 小朋友 先生 女士 老师 学生 同学 医生'),
    set('hsk1-food', t('Food and drink'), 1, '吃', '吃 喝 早饭 午饭 晚饭 做饭 菜 米饭 面条儿 饺子 包子 面包 鸡蛋 水果 苹果 水 茶 牛奶 杯子 好吃'),
    set('hsk1-time', t('Time and days'), 1, '天', '昨天 今天 明天 去年 今年 明年 早上 上午 中午 下午 晚上 白天 现在 时候 时间 小时 分钟 半 星期 星期天'),
    set('hsk2-travel', t('Getting around'), 2, '路', '走路 打车 公交车 地铁 车站 机场 票 机票 旅游 出国 酒店 路 左边 右边 前面 后面 旁边 门口 远 近'),
    set('hsk3-health', t('Body and health'), 3, '脸', '脸 嘴 耳朵 牙 头发 脚 腿 胖 瘦 饿 渴 健康 锻炼 感冒 发烧 检查 病人 住院 出院 照顾'),
  ],
  ko: [],
};
