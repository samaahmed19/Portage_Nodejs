import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppEnv, loadEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { AuditModule } from './audit/audit.module';
import { AccountsModule } from './accounts/accounts.module';
import { AuthGuard } from './common/auth/auth.guard';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { ChildrenModule } from './children/children.module';
import { StaffModule } from './staff/staff.module';
import { PlatformModule } from './platform/platform.module';
import { HealthController } from './health/health.controller';
import { SeedService } from './bootstrap/seed.service';
import { EnvModule } from './config/env.module';
import { CatalogModule } from './catalog/catalog.module';
import { AssessmentsModule } from './assessments/assessments.module';
import { WeeklyPlansModule } from './weekly-plans/weekly-plans.module';
import { CyclesModule } from './cycles/cycles.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ActivityLogModule } from './activity-log/activity-log.module';
import { DevTeamModule } from './dev-team/dev-team.module';
import { ShowcaseModule } from './bootstrap/showcase.module';
import { AiModule } from './ai/ai.module';
import { LanguageGamesModule } from './language-games/language-games.module';
import { ActivityGuidesModule } from './activity-guides/activity-guides.module';

const env: AppEnv = loadEnv();

@Module({
  imports: [
    EnvModule.register(env),
    JwtModule.register({ global: true, secret: env.jwtSecret }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: env.nodeEnv === 'test' ? 10_000 : 300 }]),
    DatabaseModule,
    AuditModule,
    AccountsModule,
    AuthModule,
    ProfileModule,
    ChildrenModule,
    StaffModule,
    PlatformModule,
    CatalogModule,
    AssessmentsModule,
    WeeklyPlansModule,
    CyclesModule,
    NotificationsModule,
    ActivityLogModule,
    DevTeamModule,
    ShowcaseModule,
    AiModule,
    LanguageGamesModule,
    ActivityGuidesModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: rate limit first, then authentication on every route not marked @Public().
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    SeedService,
  ],
})
export class AppModule {}

